import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { AiAssistant } from "@/components/patterns/ai-assistant/AiAssistant";
import { CustomTable } from "@/components/patterns/data-table/CustomTable";
import { FilterBar } from "@/components/patterns/filter-bar/FilterBar";
import { ASSIGNED_OPTIONS } from "@/components/patterns/filter-bar/filter-options";
import { StatusPill } from "@/components/ui/StatusPill";
import { TextLink } from "@/components/ui/TextLink";
import { ago, firstName } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { requireRole } from "@/lib/session";
import {
    QUEUE_STATUS,
    filterReviewItems,
    listReviewItems,
    listStaff,
} from "@/lib/review-queue";
import { cn } from "@/lib/utils";
import "@/components/patterns/review/Review.css";

const SORT_OPTIONS = [
    { value: "oldest", label: "Oldest first" },
    { value: "newest", label: "Most recent first" },
];

export const metadata = { title: "Review queue · FlowOui Staff" };

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// A finding = a finished AI check with at least one issue that staff haven't dismissed.
const issueCount = (scan) => scan?.result?.issues?.length ?? 0;
const hasFinding = (scan) =>
    scan?.status === "done" &&
    scan.decision !== "dismissed" &&
    issueCount(scan) > 0;

// The AI check column for one row: { label, tone } for a StatusPill, or null for a dash.
// The check runs when staff open a document, so a waiting document may not have one yet.
function aiCheckFor(row, scan) {
    if (row.kind !== "document") return null; // intakes aren't checked by AI
    if (!scan)
        return row.pending ? { label: "Not checked yet", tone: "muted" } : null;
    if (scan.status === "failed")
        return { label: "Couldn't check", tone: "muted" };
    if (scan.decision === "dismissed")
        return { label: "Finding dismissed", tone: "muted" };
    if (hasFinding(scan)) {
        const n = issueCount(scan);
        return {
            label: n === 1 ? "Possible issue" : `${n} possible issues`,
            tone: "warning",
        };
    }
    return { label: "No issues detected", tone: "success" };
}

// What the AI review assistant says, from the documents waiting for review and their saved AI
// checks (document_scans).
function assistantFor(pendingDocs, scanFor) {
    const flagged = pendingDocs.filter((row) => hasFinding(scanFor(row)));
    const unchecked = pendingDocs.filter((row) => !scanFor(row)).length;
    const name = (row) =>
        `${firstName(row.client.full_name) || "A client"}'s ${row.title.toLowerCase()}`;

    let message;
    if (pendingDocs.length === 0) {
        message = "No documents are waiting for review right now.";
    } else if (flagged.length === 1) {
        message = `${name(flagged[0])} has a finding for staff to review.`;
    } else if (flagged.length > 1) {
        message = `${name(flagged[0])} and ${plural(flagged.length - 1, "more document")} have findings for staff to review.`;
    } else if (unchecked < pendingDocs.length) {
        message = "No issues found in the files checked so far.";
    } else {
        message = "No files checked yet. Open a document to run the AI check.";
    }

    return {
        message,
        href: flagged[0]?.href,
        status:
            pendingDocs.length === 0
                ? "Nothing to check"
                : unchecked > 0
                  ? `${plural(unchecked, "file")} not checked yet`
                  : "All files checked",
    };
}

// What the queue says after a review (?notice=… from app/staff/review/actions.js).
const NOTICES = {
    "intake-changes": (name, item) => ({
        title: `Changes requested from ${name}`,
        body: `Next action: ${name}. The request is attached to ${item} in the intake and appears in Updates & Memo.`,
    }),
    "intake-complete": (name) => ({
        title: `${name}'s intake review is complete`,
        body: "Intake information has been checked. Consultant review and application decisions remain separate.",
    }),
    "doc-approved": (name, item) => ({
        title: `${name}'s ${item} has been approved`,
        body: "The document is approved. Other submissions remain in your review queue.",
    }),
    "doc-changes": (name, item) => ({
        title: `Changes requested from ${name}`,
        body: `Next action: ${name}. The feedback stays with the ${item} requirement and is visible in Updates & Memo.`,
    }),
};

const pick = (value, allowed, fallback) =>
    allowed.includes(value) ? value : fallback;

// Staff review queue: everything clients sent that needs checking (intakes, document uploads),
// one row per item. Filters live in the URL: ?tab=pending|reviewed &type=all|intake|documents
// &assigned=everyone|me|unassigned &sort=oldest|newest &q=search
export default async function ReviewQueuePage({ searchParams }) {
    const params = await searchParams;
    const tab = pick(params.tab, ["pending", "reviewed"], "pending");
    const type = pick(params.type, ["all", "intake", "documents"], "all");
    const assigned = pick(
        params.assigned,
        ["everyone", "me", "unassigned"],
        "everyone",
    );
    const sort = pick(
        params.sort,
        ["oldest", "newest"],
        tab === "reviewed" ? "newest" : "oldest",
    );
    const q = typeof params.q === "string" ? params.q : "";

    const { supabase, user } = await requireRole("staff");
    const staff = await listStaff(supabase);
    const rows = await listReviewItems(supabase, staff);
    // Saved AI checks of every document in the queue (read only): for the assistant and the
    // AI check column
    const documentRows = rows.filter((row) => row.kind === "document");
    const scans = documentRows.length
        ? ((
              await supabase
                  .from("document_scans")
                  .select("document_id, status, result, decision")
                  .in(
                      "document_id",
                      documentRows.map((row) => row.id.replace(/^doc-/, "")),
                  )
          ).data ?? [])
        : [];
    const scansByRow = new Map(
        scans.map((scan) => [`doc-${scan.document_id}`, scan]),
    );
    const scanFor = (row) => scansByRow.get(row.id);
    const pendingDocs = documentRows.filter((row) => row.pending);
    const assistant = assistantFor(pendingDocs, scanFor);
    const filters = { type, assigned, sort, search: q, me: user.id };
    const shown = filterReviewItems(rows, { ...filters, tab });
    const pendingCount = filterReviewItems(rows, {
        ...filters,
        type: "all",
        tab: "pending",
    }).length;

    const notice = NOTICES[params.notice]?.(
        String(params.name ?? "the client"),
        String(params.item ?? "the item"),
    );

    // This page's URL with some filters changed.
    const hrefWith = (changes) => {
        const next = new URLSearchParams();
        const all = { tab, type, assigned, sort, q, ...changes };
        for (const [key, value] of Object.entries(all))
            if (value) next.set(key, value);
        return `${ROUTES.staff.review}?${next}`;
    };

    const reviewed = tab === "reviewed";
    const columns = [
        { key: "client", header: "Client / application", width: "14%" },
        { key: "submission", header: "Submission", width: "21%" },
        { key: "when", header: reviewed ? "Reviewed" : "Received" },
        { key: "assigned", header: "Assigned to" },
        { key: "status", header: "Status", width: "13%" },
        { key: "aiCheck", header: "AI check", width: "13%" },
        { key: "action", header: "Action", width: "17%" },
    ];
    const tableRows = shown.map((row) => {
        const status = QUEUE_STATUS[row.status];
        const aiCheck = aiCheckFor(row, scanFor(row));
        return {
            id: row.id,
            client: (
                <span className="review-cell">
                    <span className="review-cell__title">
                        {row.client.full_name || row.client.email}
                    </span>
                    <span className="review-cell__meta">
                        {row.client.application_ref}
                    </span>
                </span>
            ),
            submission: (
                <span className="review-cell">
                    <span className="review-cell__title">{row.title}</span>
                    <span className="review-cell__meta">{row.subtitle}</span>
                </span>
            ),
            when: reviewed
                ? row.reviewedAt
                    ? ago(row.reviewedAt)
                    : "—"
                : ago(row.receivedAt),
            assigned: row.assignedTo === user.id ? "You" : row.assignedName,
            status: <StatusPill tone={status.tone}>{status.label}</StatusPill>,
            aiCheck: aiCheck ? (
                <StatusPill tone={aiCheck.tone}>{aiCheck.label}</StatusPill>
            ) : (
                <span className="staff-page__muted">—</span>
            ),
            action: (
                <TextLink href={row.href}>
                    {row.action}
                    <ArrowUpRight aria-hidden />
                </TextLink>
            ),
        };
    });

    return (
        <>
            <PageHeader
                title="Review queue"
                subtitle={
                    reviewed
                        ? "Review outcomes and feedback already sent to clients."
                        : "Review intake answers and documents submitted by your clients."
                }
            />
            <div className="review-queue">
                {notice && (
                    <div role="status" className="review-notice">
                        <p className="review-notice__title">{notice.title}</p>
                        <p className="review-notice__body">{notice.body}</p>
                    </div>
                )}

                <AiAssistant
                    {...assistant}
                    note="AI checks run when you open a submitted file. Staff decide every document outcome."
                />

                <FilterBar
                    action={ROUTES.staff.review}
                    // Keep the chosen tabs when a filter changes.
                    hidden={{ tab, type }}
                    search={{
                        value: q,
                        label: "Search client name or application number",
                        placeholder: "Search client name or application ID",
                    }}
                    filters={[
                        {
                            name: "assigned",
                            label: "Assigned to",
                            value: assigned,
                            options: ASSIGNED_OPTIONS,
                        },
                        {
                            name: "sort",
                            label: "Sort",
                            value: sort,
                            options: SORT_OPTIONS,
                        },
                    ]}
                />

                <div className="review-queue__tabs">
                    <nav aria-label="Review status" className="review-tabs">
                        {[
                            ["pending", `Pending review (${pendingCount})`],
                            ["reviewed", "Reviewed"],
                        ].map(([id, label]) => (
                            <Link
                                key={id}
                                href={hrefWith({ tab: id, sort: "" })}
                                aria-current={tab === id ? "page" : undefined}
                                className={cn(
                                    "review-tabs__tab",
                                    tab === id && "review-tabs__tab--active",
                                )}
                            >
                                {label}
                            </Link>
                        ))}
                    </nav>
                    <nav aria-label="Submission type" className="review-tabs">
                        {[
                            ["all", "All types"],
                            ["intake", "Intake"],
                            ["documents", "Documents"],
                        ].map(([id, label]) => (
                            <Link
                                key={id}
                                href={hrefWith({ type: id })}
                                aria-current={type === id ? "page" : undefined}
                                className={cn(
                                    "review-tabs__tab",
                                    type === id && "review-tabs__tab--active",
                                )}
                            >
                                {label}
                            </Link>
                        ))}
                    </nav>
                </div>

                <div className="review-queue__table">
                    <CustomTable
                        columns={columns}
                        rows={tableRows}
                        emptyMessage={
                            reviewed
                                ? "Nothing reviewed yet."
                                : q || assigned !== "everyone" || type !== "all"
                                  ? "Nothing matches these filters."
                                  : "You're all caught up: nothing is waiting for review."
                        }
                    />
                    <p className="review-queue__count">
                        {shown.length}{" "}
                        {reviewed
                            ? `reviewed ${shown.length === 1 ? "item" : "items"}`
                            : `${shown.length === 1 ? "submission" : "submissions"} · One row per submitted item`}
                    </p>
                </div>

                <div className="review-queue__next">
                    <h2 className="review-queue__next-title">
                        {reviewed
                            ? "Review history"
                            : "Next action: Your review"}
                    </h2>
                    <p className="review-queue__next-body">
                        {reviewed
                            ? "Requested changes wait for a client response. A replacement document or updated intake returns to the pending queue."
                            : "Completed reviews leave this list. Client requests stay attached to the relevant answer or document."}
                    </p>
                </div>
            </div>
        </>
    );
}
