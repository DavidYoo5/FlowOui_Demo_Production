// Document checklist logic with no UI: what each status means to the client, the list tabs,
// the overview summary and the upload rules. Items come from data/checklist-data.js.
//
// Status flow: required → (client uploads) submitted → (staff) under_review
//              → approved, or changes_required → (client uploads again) submitted ...
// "If applicable" documents (optional in data/checklist-items.js) start as "optional" instead of
// "required": the client uploads them only if they apply, and they never hold the checklist back.

// tone: the StatusPill colour for this status.
export const CHECKLIST_STATUS = {
    required: { label: "Required", nextBy: "You", tone: "neutral" },
    changes_required: {
        label: "Needs changes",
        nextBy: "You",
        tone: "warning",
    },
    submitted: { label: "Submitted", nextBy: "Case team", tone: "info" },
    under_review: { label: "In review", nextBy: "Case team", tone: "info" },
    approved: { label: "Completed", nextBy: "—", tone: "success" },
    optional: {
        label: "If applicable",
        nextBy: "You, if it applies",
        tone: "muted",
    },
};

// The client has to do something: upload, or upload again.
export const isYourAction = (item) =>
    item.status === "required" || item.status === "changes_required";

// The client can upload (or replace) a file: their action, or an "If applicable" document.
export const canUploadItem = (item) =>
    isYourAction(item) || item.status === "optional";

// What counts towards "complete": every document except "If applicable" ones nobody uploaded.
const counted = (items) => items.filter((item) => item.status !== "optional");

export const CHECKLIST_TABS = [
    { id: "all", label: "All", matches: () => true },
    { id: "mine", label: "Your action", matches: isYourAction },
    {
        id: "review",
        label: "Awaiting review",
        matches: (item) =>
            item.status === "submitted" || item.status === "under_review",
    },
    {
        id: "done",
        label: "Completed",
        matches: (item) => item.status === "approved",
    },
];

const count = (items, ...statuses) =>
    items.filter((item) => statuses.includes(item.status)).length;

// Numbers for the checklist page and the overview card.
// status: "not_started" (nothing uploaded) | "in_progress" | "complete" (all approved), as ProgressCard takes.
// summary: "1 needs changes · 1 required · 2 awaiting review", or "All 5 documents approved".
export function getChecklistSummary(allItems) {
    const items = counted(allItems);
    const completed = count(items, "approved");
    const changes = count(items, "changes_required");
    const toUpload = count(items, "required");
    const awaiting = count(items, "submitted", "under_review");
    const allDone = items.length > 0 && completed === items.length;

    const parts = [
        [changes, "needs changes"],
        [toUpload, "required"],
        [awaiting, "awaiting review"],
    ]
        .filter(([n]) => n > 0)
        .map(([n, label]) => `${n} ${label}`);

    return {
        completed,
        total: items.length,
        percent: items.length
            ? Math.round((completed / items.length) * 100)
            : 0,
        changes,
        toUpload,
        status: allDone
            ? "complete"
            : toUpload === items.length
              ? "not_started"
              : "in_progress",
        summary: allDone
            ? `All ${completed} documents approved`
            : parts.join(" · "),
    };
}

// ---- Upload ---------------------------------------------------------------

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

// Error message for a file that can't be uploaded, or undefined when it's fine. PDF only, up to 4 MB.
export function validateUploadFile(file) {
    const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf)
        return "Only PDF files can be added. Save your document as a PDF and try again.";
    if (file.size === 0)
        return "This file is empty. Choose another file and try again.";
    if (file.size > MAX_UPLOAD_BYTES)
        return "The file is larger than 4 MB. Choose a file within the limit and try again.";
    return undefined;
}

// "2.4 MB", or "180 KB" for small files.
export function formatFileSize(bytes) {
    return bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
