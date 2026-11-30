// Display helpers shared by client and staff pages.

// "2027-06-14" (a date column) → "06/14/2027". Empty → `fallback`.
export function formatDate(value, fallback = "Not set") {
    if (!value) return fallback;
    const [year, month, day] = String(value).slice(0, 10).split("-");
    return `${month}/${day}/${year}`;
}

// ISO time → "Nov 25, 2026". Empty → `fallback`.
export function formatDay(value, fallback = "—") {
    if (!value) return fallback;
    return new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

// "Alice Kim" → "Alice", for greetings.
export const firstName = (fullName) =>
    String(fullName ?? "")
        .trim()
        .split(/\s+/)[0] || "there";

// ISO time → "just now", "30 min ago", "3 hours ago", "2 days ago" (review queue). Empty → "".
export function ago(value, now = Date.now()) {
    if (!value) return "";
    const minutes = Math.max(0, Math.round((now - new Date(value)) / 60000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    const days = Math.round(hours / 24);
    return `${days} ${days === 1 ? "day" : "days"} ago`;
}
