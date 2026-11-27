// Memo & Updates logic with no UI: what a memo can be about, whose turn it is,
// the merged feed and its filters, how times read, and how database rows become memos and updates.
// Data comes from data/updates-data.js. toMemo / toUpdate turn database-style rows into memos and updates.

import { CHECKLIST_ITEMS } from "../data/checklist-items.js";

// "What is this about?" choices for a new memo; href is where its Open link goes.
export const RELATED_OPTIONS = [
    { value: "general", label: "General question" },
    { value: "intake", label: "My Intake", href: "/client/intake" },
    {
        value: "checklist",
        label: "Document checklist",
        href: "/client/checklist",
    },
    ...CHECKLIST_ITEMS.map((item) => ({
        value: `doc:${item.id}`,
        label: `Document · ${item.label}`,
        href: `/client/checklist/${item.id}`,
    })),
];

// ---- From the database --------------------------------------------------

// A memos row with its memo_messages → a Memo (shape in data/updates-data.js).
export function toMemo(row) {
    const messages = [...row.memo_messages]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((m) => ({
            from: m.author_role,
            authorName: m.author_name,
            body: m.body,
            at: m.created_at,
        }));
    const lastStaff = messages.findLast((m) => m.from === "staff");
    return {
        id: row.id,
        subject: row.subject,
        // href (the memo's Open link) comes from RELATED_OPTIONS; the table keeps only value and label.
        related: {
            value: row.related_value,
            label: row.related_label,
            href: RELATED_OPTIONS.find(
                (option) => option.value === row.related_value,
            )?.href,
        },
        messages,
        unread:
            Boolean(lastStaff) &&
            (!row.client_read_at ||
                new Date(lastStaff.at) > new Date(row.client_read_at)),
    };
}

// A notifications row → an update.
export const toUpdate = (row) => ({
    id: row.id,
    title: row.title,
    detail: row.message,
    href: row.link,
    at: row.created_at,
    unread: !row.is_read,
});

// ---- Memos ----------------------------------------------------------------

export const lastMessage = (memo) => memo.messages[memo.messages.length - 1];

// Whoever didn't write the last message is up: "client" or "team".
export const waitingOn = (memo) =>
    lastMessage(memo).from === "staff" ? "client" : "team";

// Memos and updates in one list, newest activity first: [{ kind: "memo" | "update", at, memo | update }].
export function getFeed(memos, updates) {
    return [
        ...memos.map((memo) => ({
            kind: "memo",
            at: lastMessage(memo).at,
            memo,
        })),
        ...updates.map((update) => ({ kind: "update", at: update.at, update })),
    ].sort((a, b) => b.at.localeCompare(a.at)); // ISO times sort as text
}

const isUnread = (item) =>
    item.kind === "memo" ? item.memo.unread : item.update.unread;

export const FEED_FILTERS = [
    { id: "all", label: "All activity", matches: () => true },
    { id: "memos", label: "Memos", matches: (item) => item.kind === "memo" },
    {
        id: "updates",
        label: "Updates",
        matches: (item) => item.kind === "update",
    },
    {
        id: "action",
        label: "Action needed",
        matches: (item) =>
            item.kind === "memo" && waitingOn(item.memo) === "client",
    },
    { id: "unread", label: "Unread", matches: isUnread },
];

export const countUnread = (feed) => feed.filter(isUnread).length;

// Staff side: is a client activity (its time `at`) newer than when they last looked at the
// Updates tab (`seenAt`, profiles.activity_seen_at)? Never looked: everything is new.
export const isActivityNew = (at, seenAt) =>
    Boolean(at) && (!seenAt || new Date(at) > new Date(seenAt));

// ---- Times ----------------------------------------------------------------

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// "Just now", "5m ago", "3h ago", "2d ago" (notification rows).
export function timeAgo(iso, now = Date.now()) {
    const elapsed = now - new Date(iso).getTime();
    if (elapsed < MINUTE) return "Just now";
    if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m ago`;
    if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h ago`;
    return `${Math.floor(elapsed / DAY)}d ago`;
}

// "Today, 9:30 AM", "Yesterday, 3:10 PM", "Nov 2, 11:20 AM" (feed cards), in the browser's time zone.
export function feedTime(iso, now = Date.now()) {
    const date = new Date(iso);
    const time = date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
    });
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === new Date(now).toDateString())
        return `Today, ${time}`;
    if (date.toDateString() === yesterday.toDateString())
        return `Yesterday, ${time}`;
    return `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}
