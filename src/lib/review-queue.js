// The staff review queue: one row per thing a client sent that staff need to check.
// Server only; pass the signed-in staff member's Supabase client (row level security applies).
//
//   intake    applications.status "submitted" → pending; "reviewed" / "changes_required" → reviewed
//   document  the newest upload of each checklist item: "submitted" / "under_review" → pending;
//             "approved" / "changes_required" → reviewed
// A replaced document ("v2") or an intake sent again after changes shows as a new version.
import { findChecklistItem } from "../data/checklist-items.js";
import { INTAKE_CATEGORIES } from "../data/intake-steps.js";
import { ROUTES } from "./routes.js";

const check = ({ data, error }, what) => {
    if (error) throw new Error(`Loading ${what} failed: ${error.message}`);
    return data;
};

const itemLabel = (slug) => findChecklistItem(slug)?.label ?? "Document";

export const QUEUE_STATUS = {
    awaiting: { label: "Awaiting review", tone: "outline" },
    approved: { label: "Approved", tone: "success" },
    reviewed: { label: "Reviewed", tone: "success" },
    changes: { label: "Changes requested", tone: "neutral" },
};

// Everyone who can be assigned clients: { [id]: { id, full_name, email, job_title, avatar_url } }.
export async function listStaff(supabase) {
    const rows = check(
        await supabase
            .from("profiles")
            .select("id, full_name, email, job_title, avatar_url")
            .eq("role", "staff"),
        "staff",
    );
    return Object.fromEntries(rows.map((row) => [row.id, row]));
}

const staffName = (staff, id) =>
    id ? staff[id]?.full_name || staff[id]?.email || "Staff" : "Unassigned";

// Every queue row, pending and reviewed:
//   { id, kind: "intake" | "document", client: { id, full_name, application_ref, avatar_url,
//     assigned_to }, title, subtitle, receivedAt, reviewedAt, status (QUEUE_STATUS key), pending,
//     assignedTo, assignedName, href, action }
export async function listReviewItems(supabase, staff) {
    const [clients, applications, documents, requests] = await Promise.all([
        supabase
            .from("profiles")
            .select(
                "id, full_name, email, application_ref, avatar_url, assigned_to",
            )
            .eq("role", "client")
            .then((result) => check(result, "clients")),
        supabase
            .from("applications")
            .select(
                "client_id, status, submitted_at, intake_submissions, intake_reviewed_at",
            )
            .not("submitted_at", "is", null)
            .then((result) => check(result, "applications")),
        supabase
            .from("documents")
            .select(
                "id, client_id, slug, file_name, status, reviewed_at, created_at",
            )
            .order("created_at")
            .then((result) => check(result, "documents")),
        supabase
            .from("review_requests")
            .select("client_id, label, created_at")
            .order("created_at")
            .then((result) => check(result, "review requests")),
    ]);
    const clientBy = Object.fromEntries(clients.map((c) => [c.id, c]));
    const rows = [];

    for (const app of applications) {
        const client = clientBy[app.client_id];
        if (!client || app.status === "draft") continue;
        const resent = app.intake_submissions > 1;
        const base = {
            id: `intake-${app.client_id}`,
            kind: "intake",
            client,
            receivedAt: app.submitted_at,
            reviewedAt: app.intake_reviewed_at,
            assignedTo: client.assigned_to,
            assignedName: staffName(staff, client.assigned_to),
            href: ROUTES.staff.reviewIntake(app.client_id),
        };
        if (app.status === "submitted") {
            rows.push({
                ...base,
                title: resent ? "Updated intake answers" : "Intake submitted",
                subtitle: resent
                    ? "Intake · Requested changes"
                    : "Intake · Full submission",
                status: "awaiting",
                pending: true,
                action: resent ? "Review changes" : "Review intake",
            });
        } else if (app.status === "changes_required") {
            const latest = requests.findLast(
                (r) => r.client_id === app.client_id,
            );
            const field = latest?.label.split(" / ").at(-1);
            rows.push({
                ...base,
                title: field ? `${field} clarification` : "Intake changes",
                subtitle: "Intake · Feedback sent",
                status: "changes",
                pending: false,
                action: "View feedback",
            });
        } else if (app.status === "reviewed") {
            rows.push({
                ...base,
                title: "Intake review",
                subtitle: `Intake · All ${INTAKE_CATEGORIES.length} sections checked`,
                status: "reviewed",
                pending: false,
                action: "View intake",
            });
        }
    }

    // Documents: the newest upload per client + checklist item, with its version number.
    const versions = {};
    for (const doc of documents) {
        const key = `${doc.client_id}:${doc.slug}`;
        (versions[key] ??= []).push(doc);
    }
    for (const list of Object.values(versions)) {
        const doc = list.at(-1);
        const client = clientBy[doc.client_id];
        if (!client) continue;
        const version = list.length;
        const label = itemLabel(doc.slug);
        const replacement = version > 1;
        const pending = ["submitted", "under_review"].includes(doc.status);
        rows.push({
            id: `doc-${doc.id}`,
            kind: "document",
            client,
            title: replacement
                ? `Replacement ${label.toLowerCase()} · v${version}`
                : label,
            subtitle: replacement
                ? "Document · New version"
                : "Document · First submission",
            receivedAt: doc.created_at,
            reviewedAt: doc.reviewed_at,
            assignedTo: client.assigned_to,
            assignedName: staffName(staff, client.assigned_to),
            href: ROUTES.staff.reviewDocument(doc.id),
            pending,
            status: pending
                ? "awaiting"
                : doc.status === "approved"
                  ? "approved"
                  : "changes",
            action: pending
                ? replacement
                    ? "Compare versions"
                    : "Review document"
                : doc.status === "approved"
                  ? "View outcome"
                  : "View feedback",
        });
    }
    return rows;
}

// Everything the Review intake page needs for one client, or null if there's no such client:
//   { client, application, answers: { [stepId]: answer }, requests: [all review_requests, oldest first] }
export async function getIntakeReview(supabase, clientId) {
    const [client, application, answers, requests] = await Promise.all([
        supabase
            .from("profiles")
            .select(
                "id, full_name, email, application_ref, avatar_url, assigned_to",
            )
            .eq("id", clientId)
            .eq("role", "client")
            .maybeSingle()
            .then((result) => check(result, "client")),
        supabase
            .from("applications")
            .select(
                "status, submitted_at, intake_submissions, intake_reviewed_sections, intake_reviewed_at",
            )
            .eq("client_id", clientId)
            .maybeSingle()
            .then((result) => check(result, "application")),
        supabase
            .from("intake_answers")
            .select("step_id, answer")
            .eq("client_id", clientId)
            .then((result) => check(result, "intake")),
        supabase
            .from("review_requests")
            .select(
                "id, step_id, field_name, category, label, message, created_by_name, created_at, resolved_at",
            )
            .eq("client_id", clientId)
            .order("created_at")
            .then((result) => check(result, "review requests")),
    ]);
    if (!client) return null;
    return {
        client,
        application,
        answers: Object.fromEntries(
            answers.map((row) => [row.step_id, row.answer]),
        ),
        requests,
    };
}

// Everything the Review document page needs for one upload, or null:
//   { document, client, versions: [every upload of this item, oldest first], version (1-based) }
export async function getDocumentReview(supabase, documentId) {
    const document = check(
        await supabase
            .from("documents")
            .select(
                "id, client_id, slug, file_name, file_size, storage_path, status, review_notes, reviewed_by, reviewed_at, created_at",
            )
            .eq("id", documentId)
            .maybeSingle(),
        "document",
    );
    if (!document) return null;
    const [client, versions] = await Promise.all([
        supabase
            .from("profiles")
            .select(
                "id, full_name, email, application_ref, assigned_to, visa_type",
            )
            .eq("id", document.client_id)
            .maybeSingle()
            .then((result) => check(result, "client")),
        supabase
            .from("documents")
            .select(
                "id, file_name, storage_path, status, review_notes, reviewed_by, reviewed_at, created_at",
            )
            .eq("client_id", document.client_id)
            .eq("slug", document.slug)
            .order("created_at")
            .then((result) => check(result, "document versions")),
    ]);
    return {
        document,
        client,
        versions,
        version: versions.findIndex((v) => v.id === document.id) + 1,
    };
}

// A link to view a stored PDF for 10 minutes (staff can read every client's documents), or null.
export async function documentLink(supabase, path) {
    if (!path) return null;
    const { data } = await supabase.storage
        .from("documents")
        .createSignedUrl(path, 600);
    return data?.signedUrl ?? null;
}

// The rows to show for the queue page's filters (all from the URL):
//   tab "pending" | "reviewed", type "all" | "intake" | "documents",
//   assigned "everyone" | "me" | "unassigned", sort "oldest" | "newest", search text.
export function filterReviewItems(
    rows,
    { tab, type, assigned, sort, search, me },
) {
    const term = search.trim().toLowerCase();
    const filtered = rows.filter(
        (row) =>
            row.pending === (tab !== "reviewed") &&
            (type === "all" ||
                (type === "intake"
                    ? row.kind === "intake"
                    : row.kind === "document")) &&
            (assigned === "everyone" ||
                (assigned === "me"
                    ? row.assignedTo === me
                    : !row.assignedTo)) &&
            (!term ||
                (row.client.full_name ?? "").toLowerCase().includes(term) ||
                (row.client.application_ref ?? "")
                    .toLowerCase()
                    .includes(term) ||
                (row.client.email ?? "").toLowerCase().includes(term)),
    );
    // Pending: by when it arrived. Reviewed: by when it was reviewed.
    const at = (row) =>
        (tab === "reviewed" ? row.reviewedAt : row.receivedAt) ?? "";
    return filtered.sort((a, b) =>
        sort === "newest"
            ? at(b).localeCompare(at(a))
            : at(a).localeCompare(at(b)),
    );
}
