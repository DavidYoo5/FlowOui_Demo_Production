// The site's address for links in emails, e.g. "https://app.flowoui.com". Server only.
// NEXT_PUBLIC_SITE_URL wins when set (set it when you deploy); otherwise it's worked out from the
// request, which is right for local development.
import { headers } from "next/headers";

export async function siteUrl() {
    if (process.env.NEXT_PUBLIC_SITE_URL)
        return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const protocol =
        h.get("x-forwarded-proto") ??
        (host?.startsWith("localhost") ? "http" : "https");
    return `${protocol}://${host}`;
}
