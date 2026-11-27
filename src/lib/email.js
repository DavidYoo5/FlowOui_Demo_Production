// Sends email through Resend (https://resend.com). Server only.
// Needs RESEND_API_KEY in .env.local; EMAIL_FROM is who it's from, e.g. "FlowOui <updates@yourdomain.com>".
// Without a key nothing is sent (the app works the same, it just skips the email), so local
// development doesn't need one.

const RESEND_URL = "https://api.resend.com/emails";
// Resend's test sender: works without your own domain, but only delivers to your own Resend account email.
const DEFAULT_FROM = "FlowOui <onboarding@resend.dev>";

// { sent: true } | { skipped: reason } | { error: message }. Never throws: an email problem
// mustn't stop the save it's about.
export async function sendEmail({ to, subject, html, text }) {
    const key = process.env.RESEND_API_KEY;
    if (!key) return { skipped: "RESEND_API_KEY is not set" };
    if (!to) return { skipped: "no recipient" };
    try {
        const response = await fetch(RESEND_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${key}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                from: process.env.EMAIL_FROM || DEFAULT_FROM,
                to,
                subject,
                html,
                text,
            }),
        });
        if (!response.ok) {
            const detail = await response.text();
            console.error("Sending email failed", response.status, detail);
            return { error: `Resend said ${response.status}` };
        }
        return { sent: true };
    } catch (error) {
        console.error("Sending email failed", error);
        return { error: error.message };
    }
}

const escapeHtml = (value) =>
    String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");

// A simple FlowOui email: greeting, heading, message, button. Returns { html, text }.
// Everything passed in is treated as plain text (escaped), so client or staff writing can't
// inject markup.
export function notificationEmail({
    firstName,
    heading,
    message,
    buttonLabel,
    url,
}) {
    const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f8f8f5;font-family:Inter,Arial,sans-serif;color:#13293d">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8f1f2;border-radius:14px;padding:32px">
    <p style="margin:0 0 24px;font-size:20px;font-weight:700;color:#13293d">FlowOui</p>
    <p style="margin:0 0 8px;font-size:16px">Hi ${escapeHtml(firstName)},</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#13293d">${escapeHtml(heading)}</h1>
    ${message ? `<p style="margin:0 0 24px;font-size:15px;line-height:1.5;white-space:pre-wrap">${escapeHtml(message)}</p>` : ""}
    <a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;border-radius:9999px;background:#006494;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none">${escapeHtml(buttonLabel)}</a>
    <p style="margin:32px 0 0;font-size:12px;color:#5b7283">You're getting this because you have a FlowOui account. You can turn these emails off on My Profile.</p>
  </div>
</body></html>`;
    const text = `Hi ${firstName},\n\n${heading}\n\n${message ? `${message}\n\n` : ""}${buttonLabel}: ${url}\n\nYou can turn these emails off on My Profile.`;
    return { html, text };
}
