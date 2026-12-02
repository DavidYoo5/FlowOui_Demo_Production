// A `next` URL from the query string, kept only if it's a path on this site (no open redirects).
// Browsers read a backslash like a slash, so "/\evil.com" means "//evil.com" (another site): any
// backslash or control character is refused, and the path must still resolve to this site.
export function safeNext(next, fallback = "/") {
    const value = String(next ?? "");
    if (!value.startsWith("/") || value.startsWith("//")) return fallback;
    if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
    const base = "https://flowoui.invalid";
    try {
        if (new URL(value, base).origin !== base) return fallback;
    } catch {
        return fallback;
    }
    return value;
}
