"use server";

// Staff changes: assigning a client's visa type and sending invitations.
// Every action first checks the caller is staff (requireStaffAction), then uses the secret-key
// client, because these writes are blocked for normal users by row level security.
// Each returns { ok, message } for the form to show (used with useActionState).

import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { emailMemoToClient, notifyClient } from "@/lib/notify";
import { requireStaffAction } from "@/lib/session";
import { siteUrl } from "@/lib/site-url";
import { ROUTES } from "@/lib/routes";
import { isVisaType, visaTypeLabel } from "@/lib/visa-types";
import { formatDate } from "@/lib/format";
import { findChecklistItem } from "@/data/checklist-items";
import { RELATED_OPTIONS } from "@/lib/updates";
import { getClient } from "@/lib/staff-data";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const fail = (message) => ({ ok: false, message });
const read = (formData, name) => String(formData.get(name) ?? "").trim();

// "" or a known visa type → the value to save (null = not assigned), or undefined if invalid.
function parseVisaType(value) {
    if (!value) return null;
    return isVisaType(value) ? value : undefined;
}
function parseDate(value) {
    if (!value) return null;
    return DATE_PATTERN.test(value) ? value : undefined;
}

function friendlyAuthError(error) {
    const message = error?.message ?? "";
    if (/rate limit/i.test(message))
        return "Supabase's email limit was reached. Wait a while, or set up your own email (SMTP) in Supabase → Authentication → Emails.";
    if (
        /already been registered|already registered|email_exists/i.test(message)
    )
        return "This email already has a FlowOui account.";
    return message || "Supabase couldn't send the email. Try again.";
}

// ---- Visa type and due date ------------------------------------------------

export async function assignCase(_previous, formData) {
    try {
        await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const clientId = read(formData, "clientId");
    const visaType = parseVisaType(read(formData, "visaType"));
    const dueDate = parseDate(read(formData, "dueDate"));
    if (visaType === undefined)
        return fail("Choose a visa type from the list.");
    if (dueDate === undefined) return fail("Enter the due date as a date.");
    const assignedTo = read(formData, "assignedTo") || null;

    const admin = getSupabaseAdminClient();
    if (assignedTo) {
        const { data: assignee } = await admin
            .from("profiles")
            .select("id")
            .eq("id", assignedTo)
            .eq("role", "staff")
            .maybeSingle();
        if (!assignee) return fail("Choose a staff member from the list.");
    }
    const { data: before } = await admin
        .from("profiles")
        .select("visa_type, due_date")
        .eq("id", clientId)
        .eq("role", "client")
        .maybeSingle();
    if (!before) return fail("This client no longer exists.");

    const { error } = await admin
        .from("profiles")
        .update({
            visa_type: visaType,
            due_date: dueDate,
            assigned_to: assignedTo,
        })
        .eq("id", clientId);
    if (error) {
        console.error("Assigning visa type failed", error);
        return fail("We couldn't save the case details. Try again.");
    }

    // Tell the client in their Updates & Memo feed when something they can see changed.
    const changes = [];
    if (visaType && visaType !== before.visa_type)
        changes.push(`Your visa type is ${visaTypeLabel(visaType)}.`);
    if (dueDate && dueDate !== before.due_date)
        changes.push(`Your due date is ${formatDate(dueDate)}.`);
    if (changes.length) {
        await notifyClient(admin, clientId, {
            title: "Your application details were updated",
            detail: changes.join(" "),
            href: ROUTES.client.overview,
        });
    }

    revalidatePath(ROUTES.staff.client(clientId));
    revalidatePath(ROUTES.staff.clients);
    revalidatePath(ROUTES.staff.review);
    revalidatePath(ROUTES.staff.overview);
    return {
        ok: true,
        message: visaType
            ? `Saved. The client now sees “${visaTypeLabel(visaType)}” on their application.`
            : "Saved. The visa type is cleared.",
    };
}

// ---- Documents -----------------------------------------------------------------

// A link to open a client's uploaded PDF, valid for 10 minutes. Uses the staff member's own
// session, so storage rules decide (staff can read every client's documents).
export async function openDocument(documentId) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const { data: doc } = await session.supabase
        .from("documents")
        .select("storage_path")
        .eq("id", documentId)
        .maybeSingle();
    if (!doc?.storage_path)
        return fail(
            "This upload was made before files were stored, so there's no file to open.",
        );
    const { data, error } = await session.supabase.storage
        .from("documents")
        .createSignedUrl(doc.storage_path, 600);
    if (error) return fail("We couldn't open this file. Try again.");
    return { ok: true, url: data.signedUrl };
}

const REVIEW_DECISIONS = {
    approved: {
        title: (label) => `${label} approved`,
        detail: () => "Your case team reviewed and accepted this document.",
    },
    changes_required: {
        title: (label) => `${label} needs changes`,
        detail: (note) => note,
    },
    under_review: null, // no update for the client
};

// Staff mark a document approved, needing changes (with a note for the client), or in review.
export async function reviewDocument(_previous, formData) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const documentId = read(formData, "documentId");
    const decision = read(formData, "decision");
    const note = read(formData, "note");
    if (!(decision in REVIEW_DECISIONS)) return fail("Choose a decision.");
    if (decision === "changes_required" && !note)
        return fail("Tell the client what needs changing.");

    const { data: doc, error } = await session.supabase
        .from("documents")
        .update({
            status: decision,
            review_notes: decision === "changes_required" ? note : null,
            reviewed_by: session.user.id,
            reviewed_at: new Date().toISOString(),
        })
        .eq("id", documentId)
        .select("client_id, slug")
        .maybeSingle();
    if (error || !doc) {
        console.error("Reviewing document failed", error);
        return fail("We couldn't save the review. Try again.");
    }

    const message = REVIEW_DECISIONS[decision];
    if (message) {
        const label = findChecklistItem(doc.slug)?.label ?? "Your document";
        await notifyClient(getSupabaseAdminClient(), doc.client_id, {
            title: message.title(label),
            detail: message.detail(note),
            href: `${ROUTES.client.checklist}/${doc.slug}`,
        });
    }

    revalidatePath(ROUTES.staff.client(doc.client_id));
    revalidatePath(ROUTES.staff.clients);
    return {
        ok: true,
        message:
            decision === "approved"
                ? "Approved. The client has been told."
                : decision === "changes_required"
                  ? "Sent back. The client sees your note."
                  : "Marked as in review.",
    };
}

// ---- RCIC sign-off -----------------------------------------------------------------
// When a client is at "RCIC review" (intake reviewed, every required document approved), an RCIC
// approves the file: it's "Ready for packaging" until something changes (lib/client-stage.js).

export async function approveForPackaging(_previous, formData) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    if (session.profile.job_title !== "RCIC")
        return fail(
            "Only an RCIC can approve a file for packaging. Ask your administrator to set your role.",
        );
    const clientId = read(formData, "clientId");
    const admin = getSupabaseAdminClient();
    const client = await getClient(admin, clientId);
    if (!client) return fail("We couldn't find this client.");
    if (client.stage.id !== "rcic_review")
        return fail(
            `This file isn't waiting for RCIC review (it's at "${client.stage.label}"). Refresh the page.`,
        );

    const { error } = await admin
        .from("applications")
        .update({
            rcic_approved_at: new Date().toISOString(),
            rcic_approved_by: session.user.id,
        })
        .eq("client_id", clientId);
    if (error) {
        console.error("RCIC approval failed", error);
        return fail("We couldn't save the approval. Try again.");
    }

    revalidatePath(ROUTES.staff.client(clientId));
    revalidatePath(ROUTES.staff.clients);
    revalidatePath(ROUTES.staff.overview);
    return { ok: true, message: "Approved. The file is ready for packaging." };
}

// ---- Memos -----------------------------------------------------------------------
// Staff write as themselves (their name shows on the message). The database marks the memo unread
// for the client, so it shows up in their Updates & Memo feed (on_staff_message trigger).

const MAX_MEMO_LENGTH = 5000;

async function sendStaffMessage(session, memoId, body) {
    return session.supabase.from("memo_messages").insert({
        memo_id: memoId,
        sender: "staff",
        author_id: session.user.id,
        author_name: session.profile.full_name || "Case team",
        body,
    });
}

// Starts a memo to a client: subject, what it's about, first message.
export async function startMemo(_previous, formData) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const clientId = read(formData, "clientId");
    const subject = read(formData, "subject");
    const body = read(formData, "body");
    const option = RELATED_OPTIONS.find(
        (item) => item.value === read(formData, "related"),
    );
    if (!subject) return fail("Add a subject.");
    if (subject.length > 200)
        return fail("Keep the subject under 200 characters.");
    if (!body) return fail("Write a message.");
    if (body.length > MAX_MEMO_LENGTH)
        return fail("Keep the message under 5,000 characters.");

    const memoId = crypto.randomUUID();
    const { error } = await session.supabase.from("memos").insert({
        id: memoId,
        client_id: clientId,
        subject,
        related: option
            ? { value: option.value, label: option.label, href: option.href }
            : { value: "general", label: "General question" },
    });
    if (error) {
        console.error("Starting memo failed", error);
        return fail("We couldn't send the memo. Try again.");
    }
    const sent = await sendStaffMessage(session, memoId, body);
    if (sent.error) {
        await session.supabase.from("memos").delete().eq("id", memoId);
        console.error("Sending memo message failed", sent.error);
        return fail("We couldn't send the memo. Try again.");
    }
    await emailMemoToClient(getSupabaseAdminClient(), clientId, {
        subject,
        body,
        authorName: session.profile.full_name || "Your case team",
        isNew: true,
    });

    revalidatePath(ROUTES.staff.client(clientId));
    revalidatePath(ROUTES.staff.updates);
    return {
        ok: true,
        message: "Memo sent. The client sees it in Updates & Memo.",
    };
}

// Replies in an existing memo.
export async function replyToMemo(_previous, formData) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const memoId = read(formData, "memoId");
    const body = read(formData, "body");
    if (!body) return fail("Write a reply.");
    if (body.length > MAX_MEMO_LENGTH)
        return fail("Keep the reply under 5,000 characters.");

    const { data: memo } = await session.supabase
        .from("memos")
        .select("client_id, subject")
        .eq("id", memoId)
        .maybeSingle();
    if (!memo) return fail("This memo no longer exists.");

    const { error } = await sendStaffMessage(session, memoId, body);
    if (error) {
        console.error("Replying to memo failed", error);
        return fail("We couldn't send your reply. Try again.");
    }
    await emailMemoToClient(getSupabaseAdminClient(), memo.client_id, {
        subject: memo.subject,
        body,
        authorName: session.profile.full_name || "Your case team",
        isNew: false,
    });

    // Replying also marks the memo read for staff (the database does it, see handle_memo_message).
    revalidatePath(ROUTES.staff.client(memo.client_id));
    revalidatePath(ROUTES.staff.overview);
    revalidatePath(ROUTES.staff.updates);
    return { ok: true, message: "Reply sent." };
}

// Mark as read / Mark as unread for staff. Read state is shared by the whole case team.
export async function setMemoRead(memoId, read) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const { data, error } = await session.supabase
        .from("memos")
        .update({ staff_unread: !read })
        .eq("id", memoId)
        .select("client_id");
    if (error || data.length === 0) {
        console.error("Marking memo read failed", error);
        return fail("We couldn't update this memo. Try again.");
    }
    revalidatePath(ROUTES.staff.updates);
    revalidatePath(ROUTES.staff.overview);
    revalidatePath(ROUTES.staff.client(data[0].client_id));
    return { ok: true };
}

// ---- Invitations -------------------------------------------------------------

// The auth user for an email, if one exists: { id, confirmed }.
async function findAccount(admin, email) {
    const { data: profile } = await admin
        .from("profiles")
        .select("id, role")
        .eq("email", email.toLowerCase())
        .maybeSingle();
    if (!profile) return null;
    const { data } = await admin.auth.admin.getUserById(profile.id);
    return {
        id: profile.id,
        role: profile.role,
        // Clicked the invite or confirmation link, or signed in at least once.
        confirmed: Boolean(
            data?.user?.email_confirmed_at || data?.user?.last_sign_in_at,
        ),
    };
}

async function sendInviteEmail(admin, invitation) {
    const { error } = await admin.auth.admin.inviteUserByEmail(
        invitation.email,
        {
            redirectTo: `${await siteUrl()}${ROUTES.acceptInvite}`,
            data: { full_name: invitation.full_name },
        },
    );
    return error;
}

export async function sendInvitation(_previous, formData) {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const email = read(formData, "email").toLowerCase();
    const fullName = read(formData, "fullName");
    const visaType = parseVisaType(read(formData, "visaType"));
    const dueDate = parseDate(read(formData, "dueDate"));
    if (!EMAIL_PATTERN.test(email)) return fail("Enter a valid email address.");
    if (visaType === undefined)
        return fail("Choose a visa type from the list.");
    if (dueDate === undefined) return fail("Enter the due date as a date.");

    const admin = getSupabaseAdminClient();
    const account = await findAccount(admin, email);
    if (account) {
        return fail(
            account.role === "staff"
                ? "This email belongs to a staff member."
                : "This email already has a FlowOui account. Find them on the Clients page.",
        );
    }

    // Save the invitation first: the database gives the new account its visa type from it.
    const { data: invitation, error: insertError } = await admin
        .from("invitations")
        .insert({
            email,
            full_name: fullName,
            visa_type: visaType,
            due_date: dueDate,
            invited_by: session.user.id,
        })
        .select()
        .single();
    if (insertError) {
        if (insertError.code === "23505")
            return fail(
                "This email already has a pending invitation. Use Resend in the list below.",
            );
        console.error("Saving invitation failed", insertError);
        return fail("We couldn't save the invitation. Try again.");
    }

    const emailError = await sendInviteEmail(admin, invitation);
    if (emailError) {
        await admin.from("invitations").delete().eq("id", invitation.id);
        return fail(friendlyAuthError(emailError));
    }

    revalidatePath(ROUTES.staff.invitations);
    revalidatePath(ROUTES.staff.overview);
    return { ok: true, message: `Invitation sent to ${email}.` };
}

// Sends a pending invitation's email again (e.g. the first one expired after 24 hours).
// Supabase only invites emails with no account, so the unused account from the first invite is
// removed and made again.
export async function resendInvitation(invitationId) {
    try {
        await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const admin = getSupabaseAdminClient();
    const { data: invitation } = await admin
        .from("invitations")
        .select()
        .eq("id", invitationId)
        .eq("status", "pending")
        .maybeSingle();
    if (!invitation) return fail("This invitation is no longer pending.");

    const account = await findAccount(admin, invitation.email);
    if (account?.confirmed) {
        await admin
            .from("invitations")
            .update({
                status: "accepted",
                accepted_at: new Date().toISOString(),
            })
            .eq("id", invitation.id);
        revalidatePath(ROUTES.staff.invitations);
        return fail(
            "This client already opened their invite. If they can't sign in, they can use “Forgot password?”.",
        );
    }
    if (account) await admin.auth.admin.deleteUser(account.id);

    const emailError = await sendInviteEmail(admin, invitation);
    if (emailError) return fail(friendlyAuthError(emailError));

    await admin
        .from("invitations")
        .update({ last_sent_at: new Date().toISOString() })
        .eq("id", invitation.id);
    revalidatePath(ROUTES.staff.invitations);
    return {
        ok: true,
        message: `Invitation sent again to ${invitation.email}.`,
    };
}

// Cancels a pending invitation. The link stops working: the unused account is removed.
export async function revokeInvitation(invitationId) {
    try {
        await requireStaffAction();
    } catch (error) {
        return fail(error.message);
    }
    const admin = getSupabaseAdminClient();
    const { data: invitation } = await admin
        .from("invitations")
        .select()
        .eq("id", invitationId)
        .eq("status", "pending")
        .maybeSingle();
    if (!invitation) return fail("This invitation is no longer pending.");

    const account = await findAccount(admin, invitation.email);
    if (account?.confirmed) {
        return fail(
            "This client already opened their invite, so it can't be revoked.",
        );
    }
    if (account) await admin.auth.admin.deleteUser(account.id);
    await admin
        .from("invitations")
        .update({ status: "revoked" })
        .eq("id", invitation.id);

    revalidatePath(ROUTES.staff.invitations);
    revalidatePath(ROUTES.staff.overview);
    return { ok: true, message: `Invitation to ${invitation.email} revoked.` };
}

// The staff member looked at the Updates tab: client activity up to now is no longer "new".
export async function markActivitySeen() {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return { ok: false, message: error.message };
    }
    const { error } = await getSupabaseAdminClient()
        .from("profiles")
        .update({ activity_seen_at: new Date().toISOString() })
        .eq("id", session.user.id);
    if (error) return { ok: false, message: "We couldn't save that." };
    // Every staff page: the sidebar dot is in the shared layout.
    revalidatePath("/staff", "layout");
    return { ok: true };
}
