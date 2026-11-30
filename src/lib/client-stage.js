// Where a client's case is, for staff: the Status column on All clients, the client page, and the
// All clients Status filter. Worked out from the application and documents; nothing stores it.
//
//   Invited → Not started → Intake in progress → Awaiting review ⇄ Changes requested
//   → Intake reviewed (documents still coming in or waiting for review)
//   → RCIC review (intake reviewed and every required document approved: an RCIC checks the file)
//   → Ready for packaging (an RCIC approved it, and nothing changed since)
//
// tone is for StatusPill.
export const CLIENT_STAGES = {
    invited: { id: "invited", label: "Invited", tone: "muted" },
    not_set_up: { id: "not_set_up", label: "Not set up", tone: "muted" },
    not_started: { id: "not_started", label: "Not started", tone: "neutral" },
    in_progress: {
        id: "in_progress",
        label: "Intake in progress",
        tone: "info",
    },
    awaiting_review: {
        id: "awaiting_review",
        label: "Awaiting review",
        tone: "info",
    },
    changes_requested: {
        id: "changes_requested",
        label: "Changes requested",
        tone: "warning",
    },
    reviewed: { id: "reviewed", label: "Intake reviewed", tone: "neutral" },
    rcic_review: { id: "rcic_review", label: "RCIC review", tone: "outline" },
    ready_for_packaging: {
        id: "ready_for_packaging",
        label: "Ready for packaging",
        tone: "success",
    },
};

// Every checklist item is approved, or is an "If applicable" one the client didn't upload.
//   items  documentStatuses() rows: { status }
const allDocumentsApproved = (items) =>
    items.length > 0 &&
    items.every((item) => ["approved", "optional"].includes(item.status));

const time = (value) => (value ? new Date(value).getTime() : 0);

// The RCIC's approval still counts: nothing was uploaded, reviewed or re-reviewed after it.
//   documents  the client's document rows: { created_at, reviewed_at }
function rcicApprovalCurrent(application, documents) {
    const approvedAt = time(application?.rcic_approved_at);
    if (!approvedAt) return false;
    const lastChange = Math.max(
        time(application.intake_reviewed_at),
        ...documents.flatMap((doc) => [
            time(doc.created_at),
            time(doc.reviewed_at),
        ]),
    );
    return approvedAt >= lastChange;
}

//   application  applications row (status, submitted_at, intake_saved_at, intake_reviewed_at,
//                rcic_approved_at), or undefined
//   invited      the client has a pending invitation and hasn't joined yet
//   visaType     profiles.visa_type: without one there's no real document checklist yet
//   items        documentStatuses() for their visa type
//   documents    their document rows
export function clientStage({
    application,
    invited = false,
    visaType = null,
    items = [],
    documents = [],
}) {
    if (invited) return CLIENT_STAGES.invited;
    if (!application) return CLIENT_STAGES.not_set_up;
    if (application.status === "changes_required")
        return CLIENT_STAGES.changes_requested;
    if (application.status === "reviewed") {
        if (!visaType || !allDocumentsApproved(items))
            return CLIENT_STAGES.reviewed;
        return rcicApprovalCurrent(application, documents)
            ? CLIENT_STAGES.ready_for_packaging
            : CLIENT_STAGES.rcic_review;
    }
    if (application.submitted_at) return CLIENT_STAGES.awaiting_review;
    if (application.intake_saved_at) return CLIENT_STAGES.in_progress;
    return CLIENT_STAGES.not_started;
}
