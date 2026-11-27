// The case package staff download from a client's page or the Review intake page. One zip:
//   - Client Intake Form (CIF).pdf: every intake answer as a filled-in form (cif-pdf.js)
//   - Case summary.pdf: client, application, document checklist and open change requests
//   - Approved documents/: each approved upload, numbered in checklist order
// Server only. Pass the signed-in staff member's Supabase client (staff can read every client's rows
// and documents).
import { zipSync } from "fflate";
import { checklistFor } from "../data/checklist-items.js";
import { CHECKLIST_STATUS } from "./checklist.js";
import { buildCifPdf } from "./cif-pdf.js";
import { formatDate, formatDay } from "./format";
import { COLORS, createWriter } from "./pdf-writer.js";
import { PROFILE_COLUMNS } from "./session";
import { visaTypeLabel } from "./visa-types.js";

export { buildCifPdf };

const check = ({ data, error }, what) => {
    if (error) throw new Error(`Loading ${what} failed: ${error.message}`);
    return data;
};

// ---- What goes in -------------------------------------------------------------------

// Everything about one client the package needs, or null if there's no such client.
export async function loadCase(supabase, clientId) {
    const client = check(
        await supabase
            .from("profiles")
            .select(PROFILE_COLUMNS)
            .eq("id", clientId)
            .eq("role", "client")
            .maybeSingle(),
        "client",
    );
    if (!client) return null;
    const [application, answers, documents, requests, staff] =
        await Promise.all([
            supabase
                .from("applications")
                .select(
                    "status, submitted_at, intake_reviewed_at, intake_reviewed_by",
                )
                .eq("client_id", clientId)
                .maybeSingle()
                .then((r) => check(r, "application")),
            supabase
                .from("intake_answers")
                .select("step_id, answer")
                .eq("client_id", clientId)
                .then((r) => check(r, "intake")),
            supabase
                .from("documents")
                .select(
                    "id, slug, file_name, storage_path, status, review_notes, reviewed_by, reviewed_at, created_at",
                )
                .eq("client_id", clientId)
                .order("created_at")
                .then((r) => check(r, "documents")),
            supabase
                .from("review_requests")
                .select("label, message, created_by_name, created_at")
                .eq("client_id", clientId)
                .is("resolved_at", null)
                .order("created_at")
                .then((r) => check(r, "review requests")),
            supabase
                .from("profiles")
                .select("id, full_name")
                .eq("role", "staff")
                .then((r) => check(r, "staff")),
        ]);
    const latest = {};
    for (const doc of documents) latest[doc.slug] = doc; // oldest first, so newest wins
    return {
        client,
        application,
        answers: Object.fromEntries(
            answers.map((row) => [row.step_id, row.answer]),
        ),
        // The checklist for their visa type, each with its newest upload.
        documents: checklistFor(client.visa_type).map((item, index) => ({
            ...item,
            number: index + 1,
            upload: latest[item.id] ?? null,
        })),
        requests,
        staffNames: Object.fromEntries(staff.map((s) => [s.id, s.full_name])),
    };
}

// ---- The case summary PDF --------------------------------------------------------------

const intakeStatus = (application) => {
    if (!application?.submitted_at) return "Not submitted yet";
    const sent = `Submitted ${formatDay(application.submitted_at)}`;
    if (application.status === "reviewed")
        return `${sent} · Reviewed ${formatDay(application.intake_reviewed_at)}`;
    if (application.status === "changes_required")
        return `${sent} · Changes requested`;
    return `${sent} · Waiting for review`;
};

// Case summary: client, application, every checklist document with its status, open change requests.
// The intake answers are in the CIF.
async function buildSummaryPdf(caseData, { preparedBy } = {}) {
    const { client, application, documents, requests, staffNames } = caseData;
    const w = await createWriter({
        title: `${client.full_name || client.email} · Case summary`,
    });
    const name = client.full_name || client.email;

    w.text("FlowOui · Case summary", {
        fontSize: 10,
        isBold: true,
        color: COLORS.blue,
        gap: 2,
    });
    w.text(name, { fontSize: 22, isBold: true, gap: 2 });
    w.text(
        `${client.application_ref ?? ""} · ${visaTypeLabel(client.visa_type)}`,
        {
            fontSize: 11,
            color: COLORS.muted,
            gap: 10,
        },
    );
    w.row("Application number", client.application_ref);
    w.row("Visa type", visaTypeLabel(client.visa_type));
    w.row("Due date", formatDate(client.due_date));
    w.row("Email", client.email);
    w.row("Phone", client.phone);
    w.row("Lives in", [client.city, client.country].filter(Boolean).join(", "));
    w.row(
        "Assigned to",
        client.assigned_to ? staffNames[client.assigned_to] : "Unassigned",
    );
    w.row("Intake", intakeStatus(application));
    w.row(
        "Package prepared",
        `${formatDay(new Date().toISOString())}${preparedBy ? ` by ${preparedBy}` : ""}`,
    );

    w.heading("Documents");
    w.text("Only approved documents are included in the case package.", {
        fontSize: 9,
        color: COLORS.muted,
    });
    for (const item of documents) {
        const upload = item.upload;
        const status = upload
            ? upload.status === "approved"
                ? "Approved" // the checklist says "Completed" to clients; staff say approved
                : (CHECKLIST_STATUS[upload.status]?.label ?? upload.status)
            : item.optional
              ? "If applicable · not uploaded"
              : "Not uploaded";
        const included = upload?.status === "approved" && upload.storage_path;
        w.rule();
        w.text(`${String(item.number).padStart(2, "0")}  ${item.label}`, {
            isBold: true,
            gap: 1,
        });
        w.row(
            "Status",
            `${status}${included ? " · included in this package" : ""}`,
            { indent: 18 },
        );
        if (upload) {
            w.row("File", upload.file_name, { indent: 18 });
            if (upload.reviewed_at)
                w.row(
                    "Reviewed",
                    `${formatDay(upload.reviewed_at)}${upload.reviewed_by ? ` by ${staffNames[upload.reviewed_by] ?? "staff"}` : ""}`,
                    { indent: 18 },
                );
            if (upload.review_notes)
                w.row("Note to client", upload.review_notes, { indent: 18 });
            if (upload.status === "approved" && !upload.storage_path)
                w.row(
                    "Note",
                    "Uploaded before files were stored, so the file isn't in this package.",
                    {
                        indent: 18,
                    },
                );
        }
    }

    if (requests.length) {
        w.heading("Open change requests (intake)");
        for (const request of requests) {
            w.rule();
            w.text(request.label || "Intake", { isBold: true, gap: 1 });
            w.text(request.message, { gap: 1 });
            w.text(
                `${request.created_by_name} · ${formatDay(request.created_at)}`,
                {
                    fontSize: 9,
                    color: COLORS.muted,
                },
            );
        }
    }

    return w.finish();
}

// ---- The zip ------------------------------------------------------------------------------

// Safe in zip entry names and download file names on every system.
const safeName = (value) =>
    String(value ?? "")
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120);

export const packageBaseName = (client) =>
    safeName(
        `${client.application_ref ?? "Client"} ${client.full_name || client.email}`,
    );

// { bytes, fileName, included, missing }: the zip, plus which approved documents went in and which
// couldn't be read from storage.
export async function buildCasePackage(
    supabase,
    caseData,
    { preparedBy } = {},
) {
    const base = packageBaseName(caseData.client);
    const files = {
        [`${base} - Client Intake Form (CIF).pdf`]: await buildCifPdf(
            caseData,
            { preparedBy },
        ),
        [`${base} - Case summary.pdf`]: await buildSummaryPdf(caseData, {
            preparedBy,
        }),
    };
    const included = [];
    const missing = [];
    for (const item of caseData.documents) {
        const upload = item.upload;
        if (upload?.status !== "approved" || !upload.storage_path) continue;
        const { data, error } = await supabase.storage
            .from("documents")
            .download(upload.storage_path);
        if (error || !data) {
            missing.push(item.label);
            continue;
        }
        const name = `Approved documents/${String(item.number).padStart(2, "0")} - ${safeName(item.label)}.pdf`;
        files[name] = new Uint8Array(await data.arrayBuffer());
        included.push(item.label);
    }
    // PDFs are already compressed: store them as they are, which is quick and just as small.
    const bytes = zipSync(files, { level: 0 });
    return { bytes, fileName: `${base} - Case package.zip`, included, missing };
}
