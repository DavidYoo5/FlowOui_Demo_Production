"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, ExternalLink, FileText, MessageSquareText } from "lucide-react";
import { openDocument, reviewDocument } from "@/app/staff/actions";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { TextLink } from "@/components/ui/TextLink";
import "./DocumentReview.css";

// Staff controls for one uploaded document (BEM block: .document-review), sized for a table cell:
// a file chip that opens the PDF, then Approve / Request changes as small links. Request changes
// opens a note the client sees. Approved documents can be reopened with Request changes.
export function DocumentReview({ document }) {
    const [result, formAction, saving] = useActionState(reviewDocument, null);
    const [asking, setAsking] = useState(false);
    const [opening, startOpening] = useTransition();
    const [openError, setOpenError] = useState("");

    function handleOpen() {
        setOpenError("");
        // Open the tab now (browsers block pop-ups opened after waiting), then point it at the file.
        const tab = window.open("", "_blank");
        startOpening(async () => {
            const link = await openDocument(document.documentId);
            if (link.ok && tab) tab.location.href = link.url;
            else {
                tab?.close();
                setOpenError(link.message ?? "We couldn't open this file.");
            }
        });
    }

    const fileChip = document.storagePath ? (
        <button
            type="button"
            className="document-review__file"
            onClick={handleOpen}
            disabled={opening}
            title={`Open ${document.fileName}`}
        >
            <FileText aria-hidden className="document-review__file-icon" />
            <span className="document-review__name">
                {opening ? "Opening…" : document.fileName}
            </span>
            <ExternalLink aria-hidden className="document-review__open-icon" />
        </button>
    ) : (
        <span className="document-review__file document-review__file--static">
            <FileText aria-hidden className="document-review__file-icon" />
            <span className="document-review__name">{document.fileName}</span>
        </span>
    );

    return (
        <div className="document-review">
            <form action={formAction} className="document-review__form">
                <input
                    type="hidden"
                    name="documentId"
                    value={document.documentId}
                />
                <div className="document-review__bar">
                    {fileChip}
                    {!asking && (
                        <div className="document-review__actions">
                            {document.status !== "approved" && (
                                <TextLink
                                    size="sm"
                                    type="submit"
                                    name="decision"
                                    value="approved"
                                    disabled={saving}
                                >
                                    <Check aria-hidden />
                                    {saving ? "Saving…" : "Approve"}
                                </TextLink>
                            )}
                            <TextLink
                                size="sm"
                                className="document-review__secondary"
                                onClick={() => setAsking(true)}
                                disabled={saving}
                            >
                                <MessageSquareText aria-hidden />
                                Request changes
                            </TextLink>
                        </div>
                    )}
                </div>

                {asking && (
                    <div className="document-review__note">
                        <Textarea
                            name="note"
                            aria-label={`What needs changing in the ${document.label.toLowerCase()}`}
                            placeholder="What needs changing? The client sees this."
                            defaultValue={document.reviewNotes ?? ""}
                            required
                            rows={3}
                        />
                        <div className="document-review__actions">
                            <Button
                                size="sm"
                                type="submit"
                                name="decision"
                                value="changes_required"
                                disabled={saving}
                            >
                                {saving ? "Sending…" : "Send to client"}
                            </Button>
                            <TextLink
                                size="sm"
                                className="document-review__secondary"
                                onClick={() => setAsking(false)}
                                disabled={saving}
                            >
                                Cancel
                            </TextLink>
                        </div>
                    </div>
                )}
            </form>
            <FormMessage variant="error">{openError}</FormMessage>
            <FormMessage variant={result?.ok ? "success" : "error"}>
                {result?.message}
            </FormMessage>
        </div>
    );
}
