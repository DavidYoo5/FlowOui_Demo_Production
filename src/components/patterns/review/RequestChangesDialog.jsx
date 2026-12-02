"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { Sparkles, X } from "lucide-react";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Textarea } from "@/components/ui/Textarea";
import "@/components/patterns/memo/MemoDialog.css";
import "./Review.css";

// "Request changes" for a review (BEM block: .memo-dialog, the same native <dialog> as memos).
// A button opens it; the staff member writes what to change and it's sent to `action`
// (a server action taking (previous, formData) that redirects back to the queue when done).
//   about    { title, note }: what the request is attached to, e.g. "Jordan Lee · Personal / Middle name"
//   fields   hidden form fields sent with the message, e.g. { clientId, stepId, fieldName, label }
//   trigger  "button" (outline pill, default) | "primary" (filled pill) | "small" (compact pill beside an answer)
//   defaultMessage  text to start the message with, e.g. the AI check's draft (aiDraft: true labels it)
//   draftAction     optional server action (fields, notes) => { ok, draft } | { ok: false, message }:
//                   adds a "Draft with AI" button that writes (or polishes) the message
export function RequestChangesDialog({
    action,
    about,
    fields,
    triggerLabel = "Request changes",
    trigger = "button",
    placeholder = "What needs to change, and how can the client fix it?",
    defaultMessage = "",
    aiDraft = false,
    draftAction,
}) {
    const dialogRef = useRef(null);
    const id = useId();
    const [result, formAction] = useActionState(action, null);
    const messageRef = useRef(null);
    const [drafted, setDrafted] = useState(aiDraft); // shows the "AI suggested draft" label
    const [draftError, setDraftError] = useState("");
    const [drafting, startDrafting] = useTransition();

    // Sends what's typed so far as notes; the AI's message replaces it (staff edit before sending).
    function draftWithAi() {
        setDraftError("");
        startDrafting(async () => {
            const outcome = await draftAction(
                fields,
                messageRef.current?.value ?? "",
            );
            if (!outcome?.ok) {
                setDraftError(
                    outcome?.message ??
                        "The AI couldn't write a draft. Try again.",
                );
                return;
            }
            messageRef.current.value = outcome.draft;
            messageRef.current.focus();
            setDrafted(true);
        });
    }

    return (
        <>
            {trigger === "small" ? (
                <button
                    type="button"
                    onClick={() => dialogRef.current.showModal()}
                    className="review-feedback"
                >
                    {triggerLabel}
                </button>
            ) : (
                <Button
                    variant={trigger === "primary" ? "primary" : "secondary"}
                    onClick={() => dialogRef.current.showModal()}
                >
                    {triggerLabel}
                </Button>
            )}
            <dialog
                ref={dialogRef}
                aria-labelledby={`${id}-title`}
                className="memo-dialog"
            >
                <form action={formAction} className="memo-dialog__form">
                    <div className="memo-dialog__header">
                        <div>
                            <h2
                                id={`${id}-title`}
                                className="memo-dialog__title"
                            >
                                Request changes
                            </h2>
                            <p className="review-dialog__intro">
                                Tell the client what needs to change and how to
                                fix it.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => dialogRef.current.close()}
                            aria-label="Close"
                            className="memo-dialog__close"
                        >
                            <X aria-hidden />
                        </button>
                    </div>

                    <div className="memo-dialog__quote">
                        <p className="review-dialog__about">{about.title}</p>
                        <p className="memo-dialog__quote-meta">
                            {about.note ??
                                "Feedback stays attached to this specific item."}
                        </p>
                    </div>

                    {Object.entries(fields).map(([name, value]) => (
                        <input
                            key={name}
                            type="hidden"
                            name={name}
                            value={value ?? ""}
                        />
                    ))}
                    {drafted && (
                        <p className="review-dialog__ai">
                            <Sparkles aria-hidden />
                            AI suggested draft · edit it before sending
                        </p>
                    )}
                    <FormField id={`${id}-message`} label="Message to client *">
                        <Textarea
                            id={`${id}-message`}
                            name="message"
                            rows={4}
                            placeholder={placeholder}
                            defaultValue={defaultMessage}
                            ref={messageRef}
                            readOnly={drafting}
                            required
                        />
                    </FormField>
                    {draftAction && (
                        <div className="review-dialog__draft">
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={draftWithAi}
                                disabled={drafting}
                            >
                                <Sparkles aria-hidden />
                                {drafting ? "Writing draft…" : "Draft with AI"}
                            </Button>
                            <p className="review-dialog__note">
                                Type a few notes first and the AI turns them into
                                a message, or leave it empty for a suggestion.
                            </p>
                        </div>
                    )}
                    <FormMessage variant="error">{draftError}</FormMessage>
                    <FormMessage variant="error">
                        {result && !result.ok && result.message}
                    </FormMessage>
                    <p className="review-dialog__note">
                        The client will see this request in Updates &amp; Memo
                        and beside the affected item.
                    </p>
                    <div className="memo-dialog__actions">
                        <Button
                            variant="secondary"
                            onClick={() => dialogRef.current.close()}
                        >
                            Cancel
                        </Button>
                        <SubmitButton pendingLabel="Sending…">
                            Send request to client
                        </SubmitButton>
                    </div>
                </form>
            </dialog>
        </>
    );
}
