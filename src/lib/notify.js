// Telling a client something happened. Server only; pass the secret-key client (staff actions
// already have it, after checking the caller is staff).
//
//   notifyClient      adds a line to their Updates & Memo feed and emails it to them
//   emailMemoToClient emails a new memo or reply (the memo itself is already saved)
//
// Emails respect the client's "Email me about updates" setting (profiles.email_notifications)
// and never block the action: if sending fails, it's logged and the save still counts.
import { notificationEmail, sendEmail } from "./email";
import { firstName } from "./format";
import { ROUTES } from "./routes";
import { siteUrl } from "./site-url";

async function recipient(admin, clientId) {
    const { data } = await admin
        .from("profiles")
        .select("email, full_name, role, email_notifications")
        .eq("id", clientId)
        .maybeSingle();
    return data?.role === "client" ? data : null;
}

async function emailClient(
    admin,
    clientId,
    { subject, heading, message, href, buttonLabel },
) {
    const client = await recipient(admin, clientId);
    if (!client?.email_notifications) return { skipped: "turned off" };
    const url = `${await siteUrl()}${href || ROUTES.client.updates}`;
    const { html, text } = notificationEmail({
        firstName: firstName(client.full_name),
        heading,
        message,
        buttonLabel,
        url,
    });
    return sendEmail({ to: client.email, subject, html, text });
}

// An update in the client's feed ("Passport approved", "Your intake has been reviewed"…), by email too.
export async function notifyClient(
    admin,
    clientId,
    { title, detail = "", href },
) {
    const { error } = await admin
        .from("updates")
        .insert({ client_id: clientId, title, detail, href });
    if (error) console.error("Saving client update failed", error);
    await emailClient(admin, clientId, {
        subject: `FlowOui: ${title}`,
        heading: title,
        message: detail,
        href,
        buttonLabel: "Open FlowOui",
    });
}

// A memo or reply from staff, by email. `isNew`: a new conversation rather than a reply.
export async function emailMemoToClient(
    admin,
    clientId,
    { subject, body, authorName, isNew },
) {
    await emailClient(admin, clientId, {
        subject: isNew
            ? `FlowOui: New memo, ${subject}`
            : `FlowOui: ${authorName} replied to "${subject}"`,
        heading: isNew
            ? `${authorName} sent you a memo: ${subject}`
            : `${authorName} replied to "${subject}"`,
        message: body,
        href: ROUTES.client.updates,
        buttonLabel: "Read and reply",
    });
}
