import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { AiFindings } from "@/components/patterns/ai-findings/AiFindings";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { RequestChangesDialog } from "@/components/patterns/review/RequestChangesDialog";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/StatusPill";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { TextLink } from "@/components/ui/TextLink";
import { checklistFor, findChecklistItem } from "@/data/checklist-items";
import { CHECKLIST_STATUS } from "@/lib/checklist";
import { ago } from "@/lib/format";
import { documentLink, getDocumentReview, listStaff } from "@/lib/review-queue";
import { ROUTES } from "@/lib/routes";
import { requireRole } from "@/lib/session";
import {
    approveDocument,
    draftDocumentChanges,
    requestDocumentChanges,
} from "../../actions";
import "@/components/patterns/review/Review.css";

export const metadata = { title: "Review document · FlowOui Staff" };
// The AI check (lib/document-scan.js) runs as a server action from this page and can take a minute.
export const maxDuration = 120;

// What to check on every document before approving it.
const CHECKS = [
    "Names and dates of birth are readable",
    "Numbers and expiry dates are clear",
    "The full page is visible, with all four corners",
];

// One uploaded document: the PDF itself (beside the previous version when it's a replacement),
// what the requirement asks for and what was asked last time, then Approve or Request changes.
export default async function ReviewDocumentPage({ params }) {
    const { documentId } = await params;
    const { supabase, user } = await requireRole("staff");
    const [review, staff, scan] = await Promise.all([
        getDocumentReview(supabase, documentId),
        listStaff(supabase),
        supabase
            .from("document_scans")
            .select("status, result, error, decision")
            .eq("document_id", documentId)
            .maybeSingle()
            .then((result) => result.data),
    ]);
    if (!review) notFound();
    const { document, client, versions, version } = review;
    const previous = version > 1 ? versions[version - 2] : null;
    const [currentUrl, previousUrl] = await Promise.all([
        documentLink(supabase, document.storage_path),
        documentLink(supabase, previous?.storage_path),
    ]);

    // The requirement as worded for this client's visa type (or the general wording).
    const item =
        checklistFor(client?.visa_type).find((i) => i.id === document.slug) ??
        findChecklistItem(document.slug);
    const label = item?.label ?? "Document";
    const clientName = client?.full_name || client?.email;
    const pending = ["submitted", "under_review"].includes(document.status);
    const previousReplaced = ["submitted", "under_review"].includes(
        previous?.status,
    );
    const assignee =
        client?.assigned_to === user.id
            ? "Assigned to you"
            : client?.assigned_to
              ? `Assigned to ${staff[client.assigned_to]?.full_name || "a colleague"}`
              : "Unassigned";
    const reviewerName = (id) => staff[id]?.full_name || "Case team";
    // The AI check's message to the client, to start Request changes with (unless staff
    // dismissed the finding). Staff can edit it, add to it or clear it before sending.
    const aiDraft =
        scan?.status === "done" && scan.decision !== "dismissed"
            ? (scan.result?.draftMessage ?? "")
            : "";

    return (
        <>
            <PageHeader
                eyebrow={
                    <>
                        <Link
                            href={ROUTES.staff.review}
                            className="review-crumb"
                        >
                            Review queue
                        </Link>{" "}
                        / {clientName} · {client?.application_ref}
                    </>
                }
                title={`Review ${previous ? "replacement " : ""}${label.toLowerCase()}`}
                subtitle={`${document.file_name} · Uploaded ${ago(document.created_at)} · ${assignee}`}
            />

            {!pending && (
                <FormMessage
                    variant={
                        document.status === "approved" ? "success" : "info"
                    }
                    className="review-page__state"
                >
                    <strong>
                        {document.status === "approved"
                            ? `Approved${document.reviewed_by ? ` by ${reviewerName(document.reviewed_by)}` : ""}`
                            : "Changes requested"}{" "}
                        {document.reviewed_at &&
                            `· ${ago(document.reviewed_at)}`}
                    </strong>
                    {document.review_notes && (
                        <span>{document.review_notes}</span>
                    )}
                </FormMessage>
            )}

            <div
                className={
                    previous ? "review-page" : "review-page review-page--wide"
                }
            >
                {previous && (
                    <Preview
                        title={`Previous version · v${version - 1}`}
                        // Still "submitted": the client swapped it for this one before anyone reviewed it
                        status={
                            previousReplaced
                                ? "Replaced by client"
                                : CHECKLIST_STATUS[previous.status]?.label
                        }
                        tone={
                            previousReplaced
                                ? "muted"
                                : CHECKLIST_STATUS[previous.status]?.tone
                        }
                        url={previousUrl}
                        fileName={previous.file_name}
                        note={previous.review_notes}
                    />
                )}
                <Preview
                    title={`${previous ? "New upload" : "Upload"} · v${version}`}
                    status={
                        pending
                            ? "Awaiting your review"
                            : CHECKLIST_STATUS[document.status]?.label
                    }
                    tone={
                        pending
                            ? "outline"
                            : CHECKLIST_STATUS[document.status]?.tone
                    }
                    url={currentUrl}
                    fileName={document.file_name}
                    note={
                        pending
                            ? `${previous ? "Replacement supplied. " : ""}Check the original file before approving.`
                            : undefined
                    }
                />
                {/* The requirement card always comes right under the upload(s) */}
                <CustomCard className="review-page__guide review-page__guide--below">
                    <div>
                        <h2 className="card__title">{label}</h2>
                        <p className="review-page__muted">{item?.hint}</p>
                    </div>
                    {item?.provideItems && (
                        <ul className="review-list">
                            {item.provideItems.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    )}
                    {previous?.review_notes && (
                        <div className="review-tip">
                            <p className="review-tip__title">
                                Previous request
                            </p>
                            <p className="review-tip__body">
                                {previous.review_notes}
                            </p>
                            <p className="review-tip__note">
                                {reviewerName(previous.reviewed_by)}
                                {previous.reviewed_at &&
                                    ` · ${ago(previous.reviewed_at)}`}
                            </p>
                        </div>
                    )}
                    <div>
                        <p className="review-tip__title">Check this version</p>
                        <ul className="review-list">
                            {CHECKS.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    </div>
                </CustomCard>
                {/* The AI findings: the right-hand column on wide screens, after the requirement on narrow ones */}
                <div className="review-page__side">
                    <AiFindings
                        documentId={documentId}
                        scan={scan}
                        canScan={Boolean(document.storage_path)}
                        autoScan={pending}
                        about={{
                            title: `${clientName} · ${label} / v${version}`,
                        }}
                    />
                </div>
            </div>

            <div className="review-actions">
                <Button href={ROUTES.staff.review} variant="secondary">
                    Back to queue
                </Button>
                <div className="review-actions__group">
                    <RequestChangesDialog
                        // A new key when the draft arrives (the AI check finishes while the
                        // page is open), so the message box picks it up.
                        key={aiDraft}
                        action={requestDocumentChanges}
                        draftAction={draftDocumentChanges}
                        about={{
                            title: `${clientName} · ${label} / v${version}`,
                        }}
                        fields={{ documentId }}
                        placeholder="e.g. Please upload a sharper colour scan. The passport number is hard to read."
                        defaultMessage={aiDraft}
                        aiDraft={Boolean(aiDraft)}
                    />
                    {document.status !== "approved" && (
                        <form action={approveDocument.bind(null, documentId)}>
                            <SubmitButton pendingLabel="Approving…">
                                Approve {label.toLowerCase()}
                            </SubmitButton>
                        </form>
                    )}
                </div>
            </div>
        </>
    );
}

// One version of the file: its status and the PDF itself.
function Preview({ title, status, tone, url, fileName, note }) {
    return (
        <CustomCard className="review-page__preview">
            <div>
                <h2 className="card__title">{title}</h2>
                {status && <StatusPill tone={tone}>{status}</StatusPill>}
            </div>
            {url ? (
                <>
                    <iframe
                        src={url}
                        title={fileName}
                        className="review-preview"
                    />
                    <TextLink
                        href={url}
                        size="sm"
                        target="_blank"
                        rel="noreferrer"
                    >
                        Open {fileName} in a new tab
                        <ExternalLink aria-hidden />
                    </TextLink>
                </>
            ) : (
                <p className="review-preview review-preview--missing">
                    {fileName}: this upload was made before files were stored,
                    so there&apos;s no file to show.
                </p>
            )}
            {note && <p className="review-page__muted">{note}</p>}
        </CustomCard>
    );
}
