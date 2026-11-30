// A `next` URL from the query string, kept only if it's a path on this site (no open redirects).
export function safeNext(next, fallback = "/") {
    const value = String(next ?? "");
    return value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}
