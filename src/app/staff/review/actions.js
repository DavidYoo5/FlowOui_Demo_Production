"use server";

// Review queue decisions. Every action checks the caller is staff first (requireStaffAction),
// then writes with the secret key, because clients may only read these rows.
// Finished reviews go back to the queue with ?notice=… so it can say what happened.

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checklistFor, findChecklistItem } from "@/data/checklist-items";
import { INTAKE_CATEGORIES } from "@/data/intake-steps";
import { SCAN_MODEL, ScanError, scanDocument } from "@/lib/document-scan";
import {
    DraftError,
    draftDocumentRequest,
    draftIntakeRequest,
} from "@/lib/request-draft";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { firstName } from "@/lib/format";
import { notifyClient } from "@/lib/notify";
import { requireStaffAction } from "@/lib/session";
import { ROUTES } from "@/lib/routes";

const MAX_MESSAGE = 5000;
const fail = (message) => ({ ok: false, message });
const read = (formData, name) => String(formData.get(name) ?? "").trim();

function queueWith(notice, name, item) {
    const params = new URLSearchParams({ notice, name });
    if (item) params.set("item", item);
    return `${ROUTES.staff.review}?${params}`;
}

function refreshReviewPages(clientId) {
    revalidatePath(ROUTES.staff.review);
    revalidatePath(ROUTES.staff.overview);
    revalidatePath(ROUTES.staff.updates);
    revalidatePath(ROUTES.staff.client(clientId));
}

async function loadApplication(admin, clientId) {
    const { data } = await admin
        .from("applications")
        .select("status, intake_reviewed_sections")
        .eq("client_id", clientId)
        .maybeSingle();
    return data;
}

async function clientFirstName(admin, clientId) {
    const { data } = await admin
        .from("profiles")
        .select("full_name, email")
        .eq("id", clientId)
        .maybeSingle();
    return firstName(data?.full_name) === "there"
        ? (data?.email ?? "the client")
        : firstName(data?.full_name);
}

// ---- Intake --------------------------------------------------------------------

// Ticks one intake section as checked and moves on to the next unchecked one.
export async function markSectionReviewed(clientId, categoryId) {
    try {
        await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    if (!INTAKE_CATEGORIES.some((c) => c.id === categoryId))
        return fail("Unknown section.");
    const admin = getSupabaseAdminClient();
    const app = await loadApplication(admin, clientId);
    if (app?.status !== "submitted")
        return fail("This intake isn't waiting for review any more.");

    const sections = [
        ...new Set([...app.intake_reviewed_sections, categoryId]),
    ];
    const { error } = await admin
        .from("applications")
        .update({ intake_reviewed_sections: sections })
        .eq("client_id", clientId);
    if (error) return fail("We couldn't save that. Try again.");

    revalidatePath(ROUTES.staff.reviewIntake(clientId));
    const next = INTAKE_CATEGORIES.find((c) => !sections.includes(c.id));
    redirect(
        `${ROUTES.staff.reviewIntake(clientId)}?section=${next?.id ?? categoryId}`,
    );
}

// Every section checked: the intake review is done and leaves the pending queue.
export async function completeIntakeReview(clientId) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const admin = getSupabaseAdminClient();
    const app = await loadApplication(admin, clientId);
    if (app?.status !== "submitted")
        return fail("This intake isn't waiting for review any more.");
    const missing = INTAKE_CATEGORIES.filter(
        (c) => !app.intake_reviewed_sections.includes(c.id),
    );
    if (missing.length)
        return fail(
            `Check every section first: ${missing.map((c) => c.label).join(", ")}.`,
        );

    const { error } = await admin
        .from("applications")
        .update({
            status: "reviewed",
            intake_reviewed_at: new Date().toISOString(),
            intake_reviewed_by: session.user.id,
        })
        .eq("client_id", clientId);
    if (error) return fail("We couldn't complete the review. Try again.");
    await notifyClient(admin, clientId, {
        title: "Your intake has been reviewed",
        detail: "Your case team checked every section of your intake. They'll be in touch about the next steps.",
        href: ROUTES.client.intake,
    });

    refreshReviewPages(clientId);
    redirect(
        queueWith("intake-complete", await clientFirstName(admin, clientId)),
    );
}

// Sends the intake back with a request attached to one answer (or a whole section).
// The client sees it beside that answer and in Updates & Memo, edits, and sends again.
// "Draft with AI" in the Request changes dialog on the intake review: writes a message to the
// client about one field, step or section (lib/request-draft.js), from their answers and any notes
// the staff member typed. Nothing is saved or sent. Returns { ok: true, draft } or { ok: false, message }.
export async function draftIntakeChanges(fields, notes) {
    try {
        await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const about = {
        clientId: String(fields?.clientId ?? ""),
        category: String(fields?.category ?? ""),
        stepId: String(fields?.stepId ?? "") || null,
        fieldName: String(fields?.fieldName ?? "") || null,
        label: String(fields?.label ?? "").slice(0, 200),
    };
    if (!about.clientId || !about.category)
        return fail("We couldn't tell what this request is about.");
    if (String(notes ?? "").length > MAX_MESSAGE)
        return fail("Keep your notes under 5,000 characters.");
    try {
        const draft = await draftIntakeRequest(
            getSupabaseAdminClient(),
            about,
            String(notes ?? ""),
        );
        return { ok: true, draft };
    } catch (error) {
        if (error instanceof DraftError) return fail(error.message);
        console.error("Request draft failed", error);
        return fail("The AI couldn't write a draft. Try again.");
    }
}

export async function requestIntakeChanges(_previous, formData) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const clientId = read(formData, "clientId");
    const message = read(formData, "message");
    const label = read(formData, "label");
    const stepId = read(formData, "stepId") || null;
    if (!message) return fail("Tell the client what needs to change.");
    if (message.length > MAX_MESSAGE)
        return fail("Keep the message under 5,000 characters.");

    const admin = getSupabaseAdminClient();
    const app = await loadApplication(admin, clientId);
    if (!app || app.status === "draft")
        return fail("This client hasn't sent their intake yet.");

    const { error } = await admin.from("review_requests").insert({
        client_id: clientId,
        step_id: stepId,
        field_name: read(formData, "fieldName") || null,
        category: read(formData, "category") || null,
        label,
        message,
        created_by: session.user.id,
        created_by_name: session.profile.full_name || "Case team",
    });
    if (error) {
        console.error("Saving review request failed", error);
        return fail("We couldn't send the request. Try again.");
    }
    await admin
        .from("applications")
        .update({
            status: "changes_required",
            intake_reviewed_at: new Date().toISOString(),
            intake_reviewed_by: session.user.id,
        })
        .eq("client_id", clientId);
    const item = label.split(" / ").at(-1) || "your intake";
    await notifyClient(admin, clientId, {
        title: `Changes requested: ${item}`,
        detail: message,
        href: stepId
            ? `${ROUTES.client.intake}/${stepId}`
            : ROUTES.client.intake,
    });

    refreshReviewPages(clientId);
    redirect(
        queueWith(
            "intake-changes",
            await clientFirstName(admin, clientId),
            item,
        ),
    );
}

// ---- Documents ---------------------------------------------------------------------

async function loadDocument(admin, documentId) {
    const { data } = await admin
        .from("documents")
        .select("id, client_id, slug, status")
        .eq("id", documentId)
        .maybeSingle();
    return data;
}

const documentLabel = (slug) => findChecklistItem(slug)?.label ?? "Document";

// When the approval just made was the last one needed, the client's journey moves from
// Documents to Validation (components/patterns/journey-stepper/IntakeJourney.jsx): tell them.
// The list depends on their visa type; "If applicable" documents count only once uploaded.
async function announceDocumentsComplete(admin, clientId) {
    const [{ data: documents }, { data: profile }] = await Promise.all([
        admin
            .from("documents")
            .select("slug, status, created_at")
            .eq("client_id", clientId)
            .order("created_at"),
        admin
            .from("profiles")
            .select("visa_type")
            .eq("id", clientId)
            .maybeSingle(),
    ]);
    const latest = {};
    for (const doc of documents ?? []) latest[doc.slug] = doc.status;
    const allApproved = checklistFor(profile?.visa_type).every((item) =>
        item.optional && !latest[item.id]
            ? true
            : latest[item.id] === "approved",
    );
    if (!allApproved) return;
    await notifyClient(admin, clientId, {
        title: "All your documents are approved",
        detail: "Your application moves on to the next step: validation. Your case team will check everything together and let you know what's next.",
        href: ROUTES.client.overview,
    });
}

export async function approveDocument(documentId) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const admin = getSupabaseAdminClient();
    const doc = await loadDocument(admin, documentId);
    if (!doc) return fail("This document no longer exists.");

    const { error } = await admin
        .from("documents")
        .update({
            status: "approved",
            review_notes: null,
            reviewed_by: session.user.id,
            reviewed_at: new Date().toISOString(),
        })
        .eq("id", documentId);
    if (error) return fail("We couldn't approve the document. Try again.");
    const label = documentLabel(doc.slug);
    await notifyClient(admin, doc.client_id, {
        title: `${label} approved`,
        detail: "Your case team reviewed and accepted this document.",
        href: `${ROUTES.client.checklist}/${doc.slug}`,
    });
    await announceDocumentsComplete(admin, doc.client_id);

    refreshReviewPages(doc.client_id);
    redirect(
        queueWith(
            "doc-approved",
            await clientFirstName(admin, doc.client_id),
            label.toLowerCase(),
        ),
    );
}

// "Draft with AI" in the Request changes dialog on the document review / compare page: writes a
// message about one upload (lib/request-draft.js) from the requirement, its saved AI check and any
// notes the staff member typed. Nothing is saved or sent. Returns { ok: true, draft } or
// { ok: false, message }.
export async function draftDocumentChanges(fields, notes) {
    try {
        await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const documentId = String(fields?.documentId ?? "");
    if (!documentId)
        return fail("We couldn't tell which document this is about.");
    if (String(notes ?? "").length > MAX_MESSAGE)
        return fail("Keep your notes under 5,000 characters.");
    try {
        const draft = await draftDocumentRequest(
            getSupabaseAdminClient(),
            documentId,
            String(notes ?? ""),
        );
        return { ok: true, draft };
    } catch (error) {
        if (error instanceof DraftError) return fail(error.message);
        console.error("Document request draft failed", error);
        return fail("The AI couldn't write a draft. Try again.");
    }
}

export async function requestDocumentChanges(_previous, formData) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const documentId = read(formData, "documentId");
    const message = read(formData, "message");
    if (!message) return fail("Tell the client what needs to change.");
    if (message.length > MAX_MESSAGE)
        return fail("Keep the message under 5,000 characters.");

    const admin = getSupabaseAdminClient();
    const doc = await loadDocument(admin, documentId);
    if (!doc) return fail("This document no longer exists.");

    const { error } = await admin
        .from("documents")
        .update({
            status: "changes_required",
            review_notes: message,
            reviewed_by: session.user.id,
            reviewed_at: new Date().toISOString(),
        })
        .eq("id", documentId);
    if (error) return fail("We couldn't send the request. Try again.");
    const label = documentLabel(doc.slug);
    await notifyClient(admin, doc.client_id, {
        title: `${label} needs changes`,
        detail: message,
        href: `${ROUTES.client.checklist}/${doc.slug}`,
    });

    refreshReviewPages(doc.client_id);
    redirect(
        queueWith(
            "doc-changes",
            await clientFirstName(admin, doc.client_id),
            label.toLowerCase(),
        ),
    );
}

// ---- AI document check ---------------------------------------------------------

// Runs the AI check on one document (lib/document-scan.js) and saves the result, replacing any
// earlier check and its decision. Returns { ok: true } or { ok: false, message }.
export async function runDocumentScan(documentId) {
    try {
        await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const admin = getSupabaseAdminClient();
    const doc = await loadDocument(admin, documentId);
    if (!doc) return fail("This document no longer exists.");

    let row;
    try {
        const { result, model } = await scanDocument(admin, documentId);
        row = { status: "done", result, model, error: null };
    } catch (error) {
        if (!(error instanceof ScanError)) {
            console.error("Document scan failed", error);
        }
        row = {
            status: "failed",
            result: {},
            model: SCAN_MODEL,
            error:
                error instanceof ScanError
                    ? error.message
                    : "The AI check couldn't run. Try again.",
        };
    }
    const { error } = await admin.from("document_scans").upsert({
        document_id: documentId,
        client_id: doc.client_id,
        ...row,
        decision: null,
        decided_by: null,
        decided_at: null,
        created_at: new Date().toISOString(),
    });
    if (error) return fail("We couldn't save the AI check. Try again.");
    revalidatePath(ROUTES.staff.reviewDocument(documentId));
    return row.status === "done" ? { ok: true } : fail(row.error);
}

// Staff's call on the AI findings: "confirmed" (it's a real problem) or "dismissed".
export async function decideDocumentScan(documentId, decision) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    if (!["confirmed", "dismissed"].includes(decision))
        return fail("Unknown decision.");
    const { error } = await getSupabaseAdminClient()
        .from("document_scans")
        .update({
            decision,
            decided_by: session.user.id,
            decided_at: new Date().toISOString(),
        })
        .eq("document_id", documentId);
    if (error) return fail("We couldn't save that. Try again.");
    revalidatePath(ROUTES.staff.reviewDocument(documentId));
    return { ok: true };
}
