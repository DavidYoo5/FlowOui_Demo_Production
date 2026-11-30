// What staff pages read: clients with their progress, one client's intake and documents, and
// invitations. Server only; pass the signed-in staff member's Supabase client (from
// requireRole("staff")), so row level security decides what they can see.
import { checklistFor, findChecklistItem } from "../data/checklist-items.js";
import { getChecklistSummary } from "./checklist.js";
import { CLIENT_STAGES, clientStage } from "./client-stage.js";
import { PROFILE_COLUMNS } from "./session";

export { CLIENT_STAGES };

const APPLICATION_COLUMNS =
    "client_id, status, progress, intake_saved_at, submitted_at, intake_reviewed_at, rcic_approved_at, rcic_approved_by";
const DOCUMENT_COLUMNS =
    "id, client_id, slug, file_name, file_size, storage_path, status, review_notes, reviewed_at, created_at";

const check = ({ data, error }, what) => {
    if (error) throw new Error(`Loading ${what} failed: ${error.message}`);
    return data;
};

// Each checklist item for the client's visa type with its newest upload (documents oldest first),
// like data/checklist-data.js. "If applicable" documents not uploaded are "optional".
export function documentStatuses(documents, visaType) {
    const latest = {};
    for (const doc of documents) latest[doc.slug] = doc;
    return checklistFor(visaType).map((item) => {
        const doc = latest[item.id];
        return {
            id: item.id,
            label: item.label,
            optional: item.optional,
            documentId: doc?.id,
            status: doc?.status ?? (item.optional ? "optional" : "required"),
            fileName: doc?.file_name,
            fileSize: doc?.file_size,
            storagePath: doc?.storage_path,
            reviewNotes: doc?.review_notes,
            uploadedAt: doc?.created_at,
        };
    });
}

// One row per client for tables: the profile plus intake and document progress.
function summarize(profile, application, documents, invited) {
    const items = documentStatuses(documents, profile.visa_type);
    // Counts leave out "If applicable" documents the client didn't upload (lib/checklist.js).
    const counted = getChecklistSummary(items);
    return {
        ...profile,
        application,
        stage: clientStage({
            application,
            invited,
            visaType: profile.visa_type,
            items,
            documents,
        }),
        intakePercent: application?.progress ?? 0,
        intakeSubmittedAt: application?.submitted_at ?? null,
        lastActivityAt: application?.intake_saved_at ?? null,
        documentsUploaded: items.filter(
            (d) => !["required", "optional"].includes(d.status),
        ).length,
        documentsToReview: items.filter((d) =>
            ["submitted", "under_review"].includes(d.status),
        ).length,
        documentsTotal: counted.total,
        documents: items,
    };
}

// Emails with a pending invitation: those clients haven't joined yet.
async function pendingInviteEmails(supabase) {
    const rows = check(
        await supabase
            .from("invitations")
            .select("email")
            .eq("status", "pending"),
        "invitations",
    );
    return new Set(rows.map((row) => row.email.toLowerCase()));
}

// Every client, newest first. Pages filter the list with matchesClient (below).
export async function listClients(supabase) {
    const profiles = check(
        await supabase
            .from("profiles")
            .select(PROFILE_COLUMNS)
            .eq("role", "client")
            .order("created_at", { ascending: false }),
        "clients",
    );
    if (profiles.length === 0) return [];

    const ids = profiles.map((profile) => profile.id);
    const [applications, documents, invited] = await Promise.all([
        supabase
            .from("applications")
            .select(APPLICATION_COLUMNS)
            .in("client_id", ids)
            .then((result) => check(result, "applications")),
        supabase
            .from("documents")
            .select("client_id, slug, status, created_at, reviewed_at")
            .in("client_id", ids)
            .order("created_at")
            .then((result) => check(result, "documents")),
        pendingInviteEmails(supabase),
    ]);
    const appBy = Object.fromEntries(applications.map((a) => [a.client_id, a]));
    return profiles.map((profile) =>
        summarize(
            profile,
            appBy[profile.id],
            documents.filter((doc) => doc.client_id === profile.id),
            invited.has(profile.email.toLowerCase()),
        ),
    );
}

// One client by id with their intake answers and documents, or null if there's no such client.
export async function getClient(supabase, clientId) {
    const profile = check(
        await supabase
            .from("profiles")
            .select(PROFILE_COLUMNS)
            .eq("id", clientId)
            .eq("role", "client")
            .maybeSingle(),
        "client",
    );
    if (!profile) return null;

    const [application, answers, documents, invited] = await Promise.all([
        supabase
            .from("applications")
            .select(APPLICATION_COLUMNS)
            .eq("client_id", clientId)
            .maybeSingle()
            .then((result) => check(result, "application")),
        supabase
            .from("intake_answers")
            .select("step_id, answer")
            .eq("client_id", clientId)
            .then((result) => check(result, "intake")),
        supabase
            .from("documents")
            .select(DOCUMENT_COLUMNS)
            .eq("client_id", clientId)
            .order("created_at")
            .then((result) => check(result, "documents")),
        pendingInviteEmails(supabase),
    ]);
    return {
        ...summarize(
            profile,
            application,
            documents,
            invited.has(profile.email.toLowerCase()),
        ),
        answers: Object.fromEntries(
            answers.map((row) => [row.step_id, row.answer]),
        ),
    };
}

// ---- Memos -------------------------------------------------------------------

const CLIENT_JOIN =
    "client:profiles!memos_client_id_fkey(id, full_name, email, avatar_url, visa_type, application_ref, assigned_to)";
const MEMO_COLUMNS = `id, client_id, subject, related, client_unread, staff_unread, created_at, memo_messages(sender, author_id, author_name, body, created_at), ${CLIENT_JOIN}`;

// A memos row with its messages and client →
//   { id, clientId, client, subject, related, messages, unread, staffUnread, waitingOnStaff, lastAt }
// messages: [{ from: "client" | "staff", authorId, authorName, body, at }], oldest first.
// unread: the client hasn't opened the newest staff message. staffUnread: staff haven't opened
// the newest client message. waitingOnStaff: the client wrote last.
function toMemo(row) {
    const messages = [...(row.memo_messages ?? [])]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((message) => ({
            from: message.sender,
            authorId: message.author_id,
            authorName: message.author_name,
            body: message.body,
            at: message.created_at,
        }));
    return {
        id: row.id,
        clientId: row.client_id,
        client: row.client ?? null,
        subject: row.subject,
        related: row.related ?? {},
        messages,
        unread: row.client_unread,
        staffUnread: row.staff_unread,
        waitingOnStaff: messages.at(-1)?.from === "client",
        lastAt: messages.at(-1)?.at ?? row.created_at,
    };
}

// Newest activity first.
const byLatest = (a, b) => b.lastAt.localeCompare(a.lastAt);

// Every memo (or one client's, with clientId), newest activity first. Memos with no messages
// yet (a first message that failed to send) are left out.
export async function listMemos(supabase, { clientId } = {}) {
    let query = supabase.from("memos").select(MEMO_COLUMNS);
    if (clientId) query = query.eq("client_id", clientId);
    const rows = check(await query, "memos");
    return rows
        .map(toMemo)
        .filter((memo) => memo.messages.length)
        .sort(byLatest);
}

// Memos where the client wrote last (waiting for staff), across every client.
// Does any client memo have a message staff haven't opened? (Red dot on Updates & Memo.)
export async function hasStaffUnreadMemos(supabase) {
    const { count, error } = await supabase
        .from("memos")
        .select("id", { count: "exact", head: true })
        .eq("staff_unread", true);
    if (error) throw new Error(`Loading unread memos failed: ${error.message}`);
    return count > 0;
}

export async function listMemosAwaitingReply(supabase) {
    return (await listMemos(supabase)).filter((memo) => memo.waitingOnStaff);
}

// ---- Activity ------------------------------------------------------------------

// What clients did, newest first, for the staff Updates & Memo feed:
// uploads, intake submissions, accepted invitations and self sign-ups.
//   [{ id, at, client: { id, full_name, email, avatar_url }, title, detail, href }]
// `clientId` narrows it to one client. `limit` caps each kind, so one busy client can't crowd out
// everything else.
export async function listActivity(supabase, { clientId, limit = 40 } = {}) {
    const one = (query) => (clientId ? query.eq("client_id", clientId) : query);
    const [profiles, documents, applications, invitations] = await Promise.all([
        supabase
            .from("profiles")
            .select(
                "id, full_name, email, avatar_url, visa_type, application_ref, assigned_to, created_at",
            )
            .eq("role", "client")
            .then((result) => check(result, "clients")),
        one(
            supabase
                .from("documents")
                .select("id, client_id, slug, file_name, created_at")
                .order("created_at", { ascending: false })
                .limit(limit),
        ).then((result) => check(result, "documents")),
        one(
            supabase
                .from("applications")
                .select("client_id, submitted_at")
                .not("submitted_at", "is", null)
                .order("submitted_at", { ascending: false })
                .limit(limit),
        ).then((result) => check(result, "applications")),
        supabase
            .from("invitations")
            .select("id, email, status, accepted_at")
            .then((result) => check(result, "invitations")),
    ]);

    const byId = Object.fromEntries(profiles.map((p) => [p.id, p]));
    const byEmail = Object.fromEntries(
        profiles.map((p) => [p.email.toLowerCase(), p]),
    );
    const invitedEmails = new Set(
        invitations.map((invite) => invite.email.toLowerCase()),
    );
    const label = (slug) => findChecklistItem(slug)?.label ?? "A document";
    const clientHref = (id) => `/staff/clients/${id}`;

    const events = [
        ...documents.map((doc) => ({
            id: `doc-${doc.id}`,
            at: doc.created_at,
            client: byId[doc.client_id],
            title: `Uploaded ${label(doc.slug).toLowerCase()}`,
            detail: doc.file_name,
            href: clientHref(doc.client_id),
        })),
        ...applications.map((app) => ({
            id: `intake-${app.client_id}`,
            at: app.submitted_at,
            client: byId[app.client_id],
            title: "Submitted their intake",
            detail: "Ready for your review.",
            href: clientHref(app.client_id),
        })),
        ...invitations
            .filter(
                (invite) => invite.status === "accepted" && invite.accepted_at,
            )
            .map((invite) => ({
                id: `invite-${invite.id}`,
                at: invite.accepted_at,
                client: byEmail[invite.email.toLowerCase()],
                title: "Accepted their invitation",
                detail: "Their account is ready.",
                href: byEmail[invite.email.toLowerCase()]
                    ? clientHref(byEmail[invite.email.toLowerCase()].id)
                    : undefined,
            })),
        // Signed up on their own (invited clients show up as "accepted" above instead).
        ...profiles
            .filter((p) => !invitedEmails.has(p.email.toLowerCase()))
            .map((p) => ({
                id: `joined-${p.id}`,
                at: p.created_at,
                client: p,
                title: "Created an account",
                detail: "Signed up on their own.",
                href: clientHref(p.id),
            })),
    ];
    return events
        .filter(
            (event) =>
                event.client && (!clientId || event.client.id === clientId),
        )
        .sort((a, b) => b.at.localeCompare(a.at));
}

// When clients last did anything listActivity shows (upload, intake, invitation, sign-up), as an
// ISO string, or null if never. Cheap: one row from each source. For the staff "new activity" dot.
export async function latestActivityAt(supabase) {
    const newest = (query, column) =>
        query
            .not(column, "is", null)
            .order(column, { ascending: false })
            .limit(1)
            .then((result) => result.data?.[0]?.[column] ?? null);
    const times = await Promise.all([
        newest(supabase.from("documents").select("created_at"), "created_at"),
        newest(
            supabase.from("applications").select("submitted_at"),
            "submitted_at",
        ),
        newest(
            supabase.from("invitations").select("accepted_at"),
            "accepted_at",
        ),
        newest(
            supabase.from("profiles").select("created_at").eq("role", "client"),
            "created_at",
        ),
    ]);
    return times.filter(Boolean).sort().at(-1) ?? null;
}

// Clients for pickers (New memo, filter by client): [{ id, full_name, email }], by name.
export async function listClientChoices(supabase) {
    const rows = check(
        await supabase
            .from("profiles")
            .select("id, full_name, email")
            .eq("role", "client"),
        "clients",
    );
    return rows.sort((a, b) =>
        (a.full_name || a.email).localeCompare(b.full_name || b.email),
    );
}

// Staff pictures by id, for showing who wrote each staff message.
export async function listStaffAvatars(supabase) {
    const rows = check(
        await supabase
            .from("profiles")
            .select("id, avatar_url")
            .eq("role", "staff"),
        "staff",
    );
    return Object.fromEntries(rows.map((row) => [row.id, row.avatar_url]));
}

// Invitations, newest first, with who sent them.
export async function listInvitations(supabase) {
    return check(
        await supabase
            .from("invitations")
            .select(
                "id, email, full_name, visa_type, due_date, status, created_at, last_sent_at, accepted_at, invited_by_profile:profiles!invitations_invited_by_fkey(full_name)",
            )
            .order("created_at", { ascending: false }),
        "invitations",
    );
}

export const INVITATION_STATUS = {
    pending: { label: "Pending", tone: "info" },
    accepted: { label: "Accepted", tone: "success" },
    revoked: { label: "Revoked", tone: "muted" },
};

// Staff list filters (All clients, Updates & Memo): does this client match?
//   search  part of their name, email or application number (any case)
//   visa      a visa type value (lib/visa-types.js), "none" for not assigned yet, or "" for any
//   assigned  "me" (assigned to `me`, a staff id), "unassigned", or "everyone" / "" for any
export function matchesClient(
    client,
    { search = "", visa = "", assigned = "", me = null } = {},
) {
    if (!client) return false;
    const term = search.trim().toLowerCase();
    if (
        term &&
        ![client.full_name, client.email, client.application_ref].some(
            (value) => (value ?? "").toLowerCase().includes(term),
        )
    )
        return false;
    if (assigned === "me" && client.assigned_to !== me) return false;
    if (assigned === "unassigned" && client.assigned_to) return false;
    if (visa === "none") return !client.visa_type;
    if (visa) return client.visa_type === visa;
    return true;
}
