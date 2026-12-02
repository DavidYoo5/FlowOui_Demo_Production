"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink, X } from "lucide-react";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { Memo } from "@/components/patterns/memo/Memo";
import { UploadCard } from "@/components/patterns/upload-card/UploadCard";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/StatusPill";
import { TextLink } from "@/components/ui/TextLink";
import { getChecklistItem, uploadDocument } from "@/data/checklist-data";
import { getMemos } from "@/data/updates-data";
import {
    CHECKLIST_STATUS,
    formatFileSize,
    canUploadItem,
    validateUploadFile,
} from "@/lib/checklist";
import { ROUTES } from "@/lib/routes";
import { supabase, useClientData } from "@/data/client-data";
import "./ChecklistItemDetail.css";

// One file row (BEM block: .file-card): PDF tile, name, size line, optional badge or button on the right.
function FileCard({ name, meta, children }) {
    return (
        <div className="file-card">
            <span className="file-card__type">PDF</span>
            <span className="file-card__text">
                <span className="file-card__name">{name}</span>
                <span className="file-card__meta">{meta}</span>
            </span>
            {children}
        </div>
    );
}

// The uploaded PDF itself (BEM block: .file-preview), from the private "documents" bucket through a
// 10-minute link (clients may read their own folder). Phones often can't show a PDF inside the
// page, so there's always an "Open in a new tab" link under it.
function FilePreview({ path, name }) {
    const [link, setLink] = useState({ path: null, url: null, failed: false });

    useEffect(() => {
        if (!path) return;
        let current = true;
        supabase()
            .storage.from("documents")
            .createSignedUrl(path, 600)
            .then(({ data, error }) => {
                if (current)
                    setLink({ path, url: data?.signedUrl ?? null, failed: !!error });
            });
        return () => {
            current = false; // the page moved on to another file before the link came back
        };
    }, [path]);

    if (!path) {
        return (
            <p className="file-preview file-preview--message">
                This upload was made before files were stored, so there&apos;s
                no preview.
            </p>
        );
    }
    if (link.path !== path) {
        return (
            <p className="file-preview file-preview--message">
                Loading preview…
            </p>
        );
    }
    if (!link.url) {
        return (
            <p className="file-preview file-preview--message">
                The preview couldn&apos;t be loaded. Refresh the page to try
                again.
            </p>
        );
    }
    return (
        <div className="file-preview__wrap">
            {/* #navpanes=0 hides the page thumbnails; view=FitH fits the page to the width */}
            <iframe
                src={`${link.url}#navpanes=0&view=FitH`}
                title={name}
                className="file-preview"
            />
            <TextLink href={link.url} size="sm" target="_blank" rel="noreferrer">
                Open {name} in a new tab
                <ExternalLink aria-hidden />
            </TextLink>
        </div>
    );
}

// "What to provide": what this document must include. Shown beside the upload, and under
// "What happens next" once it's uploaded.
function ProvideCard({ item, className }) {
    return (
        <CustomCard title="What to provide" className={className}>
            <p className="checklist-item__text">{item.provideIntro}</p>
            <ul className="checklist-item__bullets">
                {item.provideItems.map((text) => (
                    <li key={text}>{text}</li>
                ))}
            </ul>
        </CustomCard>
    );
}

// Ticked guidance list (BEM block: .check-list).
function CheckList({ items }) {
    return (
        <ul className="check-list">
            {items.map((text) => (
                <li key={text} className="check-list__item">
                    <Check
                        className="check-list__icon"
                        strokeWidth={3}
                        aria-hidden
                    />
                    {text}
                </li>
            ))}
        </ul>
    );
}

// One checklist document (BEM block: .checklist-item): title + status, the case team's comment when
// changes are needed, then either the upload (client's turn) or the submitted file (case team's turn
// / done), with guidance cards on the right. Uploads are saved by data/checklist-data.js;
// renders once the client's data has loaded.
export function ChecklistItemDetail(props) {
    const data = useClientData();
    if (!data) return null;
    return <ChecklistItemContent {...props} data={data} />;
}

function ChecklistItemContent({ itemId, data }) {
    const item = getChecklistItem(data, itemId); // re-read after every upload
    // A document for another visa type (e.g. an old link after the visa type changed).
    if (!item) {
        return (
            <FormMessage variant="info">
                <strong>This document isn&apos;t on your checklist</strong>
                <span>
                    Your documents depend on your visa type.{" "}
                    <TextLink href={ROUTES.client.checklist}>
                        See your document checklist
                    </TextLink>
                </span>
            </FormMessage>
        );
    }
    return <ChecklistItemBody item={item} data={data} />;
}

function ChecklistItemBody({ item, data }) {
    const [file, setFile] = useState(null); // picked, not yet submitted
    const [error, setError] = useState();
    const [uploading, setUploading] = useState(false);
    const [justSubmitted, setJustSubmitted] = useState(false);
    const [replacing, setReplacing] = useState(false); // picking a new file to replace one waiting for review

    // While the case team hasn't decided yet, the client can swap in a different file (e.g. they
    // sent the wrong one). The new upload becomes the one in the staff queue; the old one stays as
    // its previous version.
    const canReplace =
        item.status === "submitted" || item.status === "under_review";
    const canUpload = canUploadItem(item) || (replacing && canReplace);
    const needsChanges = item.status === "changes_required";
    // What the case team said: their latest message in a memo about this document, else the checklist comment.
    const teamNote =
        getMemos(data)
            .filter((memo) => memo.related.value === `doc:${item.id}`)
            .flatMap((memo) =>
                memo.messages.filter((message) => message.from === "staff"),
            )
            .sort((a, b) => b.at.localeCompare(a.at))[0]?.body ??
        item.staffComment;

    function pick(files) {
        const chosen = files?.[0];
        if (!chosen) return;
        const problem = validateUploadFile(chosen);
        setError(problem);
        setFile(problem ? null : chosen);
    }

    async function submit() {
        setUploading(true);
        setError(undefined);
        try {
            await uploadDocument(item.id, file);
            setFile(null);
            setReplacing(false);
            setJustSubmitted(true);
        } catch (uploadError) {
            setError(uploadError.message); // keep the picked file so the client can retry
        }
        setUploading(false);
    }

    return (
        <div className="checklist-item">
            <header className="checklist-item__header">
                <div className="checklist-item__title-row">
                    <h1 className="checklist-item__title">{item.label}</h1>
                    <StatusPill tone={CHECKLIST_STATUS[item.status].tone}>
                        {CHECKLIST_STATUS[item.status].label}
                    </StatusPill>
                </div>
                <p className="checklist-item__hint">{item.hint}</p>
            </header>

            {needsChanges && teamNote && (
                <Memo
                    title={`${item.label} needs replacing`}
                    // The staff member who reviewed it: their picture, or initials.
                    avatarSrc={
                        data.staff?.[item.reviewedBy]?.avatar_url || undefined
                    }
                    avatarAlt={
                        data.staff?.[item.reviewedBy]?.full_name ||
                        "Your case team"
                    }
                    message={teamNote}
                    href={`${ROUTES.client.updates}?filter=action`}
                    linkLabel="Reply in Updates & Memo"
                />
            )}

            <div className="checklist-item__layout">
                <section className="checklist-item__main">
                    {canUpload ? (
                        <>
                            {(needsChanges || replacing) && item.fileName && (
                                <div className="checklist-item__group">
                                    <h2 className="checklist-item__heading">
                                        {replacing
                                            ? "The file you're replacing"
                                            : "Your previous submission"}
                                    </h2>
                                    <FileCard
                                        name={item.fileName}
                                        meta={`${formatFileSize(item.fileSize)} • ${replacing ? "Submitted, not reviewed yet" : "Previous upload"}`}
                                    />
                                </div>
                            )}

                            <h2 className="checklist-item__heading">
                                {replacing
                                    ? "Upload the correct file"
                                    : "Upload your document"}
                            </h2>
                            {error && (
                                <FormMessage variant="error">
                                    <strong>
                                        This file couldn&apos;t be added
                                    </strong>
                                    <span>{error}</span>
                                </FormMessage>
                            )}
                            {file ? (
                                <FileCard
                                    name={file.name}
                                    meta={`${formatFileSize(file.size)} • Ready to submit`}
                                >
                                    <button
                                        type="button"
                                        aria-label={`Remove ${file.name}`}
                                        onClick={() => setFile(null)}
                                        className="file-card__remove"
                                    >
                                        <X aria-hidden />
                                    </button>
                                </FileCard>
                            ) : (
                                <UploadCard
                                    // By extension only: a MIME type here can make the
                                    // Windows Open window slow to appear in Chrome.
                                    // validateUploadFile still checks it's a PDF.
                                    accept=".pdf"
                                    status="PDF · Maximum 4 MB"
                                    onFiles={pick}
                                />
                            )}

                            <div className="checklist-item__actions">
                                <Button
                                    onClick={submit}
                                    disabled={!file || uploading}
                                    wide
                                >
                                    {uploading
                                        ? "Uploading…"
                                        : replacing
                                          ? "Submit replacement"
                                          : "Submit document"}
                                </Button>
                                {replacing ? (
                                    // Back to the submitted file, which stays as it was
                                    <Button
                                        variant="secondary"
                                        wide
                                        disabled={uploading}
                                        onClick={() => {
                                            setReplacing(false);
                                            setFile(null);
                                            setError(undefined);
                                        }}
                                    >
                                        Cancel
                                    </Button>
                                ) : (
                                    <Button
                                        href={ROUTES.client.checklist}
                                        variant="secondary"
                                        wide
                                    >
                                        Cancel
                                    </Button>
                                )}
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="checklist-item__submitted">
                                {justSubmitted && (
                                    <span className="checklist-item__submitted-check">
                                        <Check strokeWidth={3} aria-hidden />
                                    </span>
                                )}
                                <div
                                    className="checklist-item__submitted-text"
                                    role={justSubmitted ? "status" : undefined}
                                >
                                    <h2 className="checklist-item__heading">
                                        {justSubmitted
                                            ? "Document submitted"
                                            : item.status === "approved"
                                              ? "Document completed"
                                              : "Your submitted document"}
                                    </h2>
                                    <p className="checklist-item__hint">
                                        {item.status === "approved"
                                            ? "Your case team reviewed and accepted this document."
                                            : `Your ${item.label.toLowerCase()} was submitted and is waiting for review by your case team.`}
                                    </p>
                                </div>
                            </div>
                            {item.fileName && (
                                <FileCard
                                    name={item.fileName}
                                    meta={`${formatFileSize(item.fileSize)} • submitted`}
                                >
                                    <StatusPill
                                        tone={
                                            CHECKLIST_STATUS[item.status].tone
                                        }
                                        className="file-card__badge"
                                    >
                                        {CHECKLIST_STATUS[item.status].label}
                                    </StatusPill>
                                </FileCard>
                            )}
                            {item.fileName && (
                                <FilePreview
                                    path={item.filePath}
                                    name={item.fileName}
                                />
                            )}
                            {canReplace && (
                                <p className="checklist-item__hint">
                                    Sent the wrong file? You can replace it
                                    until your case team reviews it.
                                </p>
                            )}
                            <div className="checklist-item__actions">
                                <Button href={ROUTES.client.checklist} wide>
                                    Back to checklist
                                </Button>
                                {canReplace && (
                                    <Button
                                        variant="secondary"
                                        wide
                                        onClick={() => {
                                            setJustSubmitted(false);
                                            setReplacing(true);
                                        }}
                                    >
                                        Replace file
                                    </Button>
                                )}
                            </div>
                        </>
                    )}
                </section>

                <div className="checklist-item__aside">
                    {canUpload ? (
                        <>
                            <ProvideCard item={item} />
                            <CustomCard
                                title="Before uploading"
                                className="checklist-item__grow"
                            >
                                <CheckList
                                    items={[
                                        "Make sure the document is clear and readable.",
                                        "Include all pages, if applicable.",
                                        "Use an accepted file type and size.",
                                    ]}
                                />
                            </CustomCard>
                        </>
                    ) : (
                        <>
                            <CustomCard title="What happens next">
                                <CheckList
                                    items={
                                        item.status === "approved"
                                            ? [
                                                  "This document is complete.",
                                                  "No further action is needed from you.",
                                              ]
                                            : [
                                                  "Your case team will review the document.",
                                                  "We will notify you if changes are needed.",
                                                  "Track the status in Document Checklist.",
                                              ]
                                    }
                                />
                            </CustomCard>
                            {/* Still shown after uploading, so the client can check what they sent */}
                            <ProvideCard
                                item={item}
                                className="checklist-item__grow"
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
