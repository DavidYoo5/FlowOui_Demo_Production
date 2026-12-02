"use client";

import { useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { addMessage, createMemo } from "@/data/updates-data";
import { getChecklist } from "@/data/checklist-data";
import { useClientData } from "@/data/client-data";
import { RELATED_OPTIONS, lastMessage } from "@/lib/updates";
import "./MemoDialog.css";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";

const REQUIRED_MESSAGE = "This answer is required.";

// A button that opens a memo form in a native <dialog> (BEM block: .memo-dialog; Esc and Cancel close it).
// Without `memo`: a new memo (what it's about, subject, message). With `memo`: a reply to that memo.
// triggerLabel is the button's content (text, or an icon plus text). triggerClassName styles the opening button (e.g. "button button--primary"). onSent runs after saving.
export function MemoDialog({ memo, triggerLabel, triggerClassName, onSent }) {
    const dialogRef = useRef(null);
    const formId = useId(); // unique field ids when several reply dialogs share the page
    const [errors, setErrors] = useState({});
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState("");
    const reply = Boolean(memo);
    // "What is this about?": general topics plus only the documents on this client's checklist
    // (it depends on their visa type).
    const data = useClientData();
    const myDocuments = new Set(
        data ? getChecklist(data).map((item) => `doc:${item.id}`) : [],
    );
    const aboutOptions = RELATED_OPTIONS.filter(
        (option) =>
            !option.value.startsWith("doc:") || myDocuments.has(option.value),
    );
    const fieldId = (name) => `${formId}-${name}`;

    function close() {
        dialogRef.current.close();
        setErrors({});
        setSendError("");
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (sending) return;
        const form = event.currentTarget;
        const data = Object.fromEntries(new FormData(form));
        const required = reply ? ["message"] : ["subject", "message"];
        const missing = required.filter(
            (name) => !String(data[name] ?? "").trim(),
        );
        setErrors(
            Object.fromEntries(missing.map((name) => [name, REQUIRED_MESSAGE])),
        );
        if (missing.length) {
            form.elements[missing[0]].focus();
            return;
        }

        setSending(true);
        setSendError("");
        try {
            if (reply) {
                await addMessage(memo.id, { body: data.message.trim() });
            } else {
                const related =
                    RELATED_OPTIONS.find(
                        (option) => option.value === data.related,
                    ) ?? RELATED_OPTIONS[0];
                await createMemo({
                    subject: data.subject.trim(),
                    related,
                    body: data.message.trim(),
                });
            }
            form.reset();
            close();
            onSent?.();
        } catch (error) {
            setSendError(error.message); // keep the dialog open with the message still typed
        }
        setSending(false);
    }

    // Typing in a field clears its error.
    function clearError(event) {
        const { name } = event.target;
        if (!errors[name]) return;
        setErrors((current) => {
            const next = { ...current };
            delete next[name];
            return next;
        });
    }

    const invalid = (name) => ({
        "aria-invalid": errors[name] ? true : undefined,
        "aria-describedby": errors[name] ? `${fieldId(name)}-error` : undefined,
    });

    return (
        <>
            <button
                type="button"
                onClick={() => dialogRef.current.showModal()}
                className={triggerClassName}
            >
                {triggerLabel}
            </button>

            <dialog
                ref={dialogRef}
                aria-labelledby={fieldId("title")}
                onClose={() => setErrors({})}
                className="memo-dialog"
            >
                <form
                    onSubmit={handleSubmit}
                    onChange={clearError}
                    noValidate
                    className="memo-dialog__form"
                >
                    <div className="memo-dialog__header">
                        <h2
                            id={fieldId("title")}
                            className="memo-dialog__title"
                        >
                            {reply
                                ? `Reply: ${memo.subject}`
                                : "New memo to your case team"}
                        </h2>
                        <button
                            type="button"
                            onClick={close}
                            aria-label="Close"
                            className="memo-dialog__close"
                        >
                            <X aria-hidden />
                        </button>
                    </div>

                    {reply ? (
                        <blockquote className="memo-dialog__quote">
                            <p className="memo-dialog__quote-meta">
                                {/* Named like the feed: you, the app's own messages as FlowOui, or the staff member */}
                                {lastMessage(memo).from === "client"
                                    ? "You"
                                    : lastMessage(memo).authorId
                                      ? lastMessage(memo).authorName
                                      : "FlowOui"}{" "}
                                wrote · {memo.related.label}
                            </p>
                            {lastMessage(memo).body}
                        </blockquote>
                    ) : (
                        <>
                            <FormField
                                id={fieldId("related")}
                                label="What is this about?"
                            >
                                <Select
                                    id={fieldId("related")}
                                    name="related"
                                    defaultValue="general"
                                >
                                    {aboutOptions.map((option) => (
                                        <option
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </option>
                                    ))}
                                </Select>
                            </FormField>
                            <FormField
                                id={fieldId("subject")}
                                label="Subject *"
                                error={errors.subject}
                            >
                                <Input
                                    id={fieldId("subject")}
                                    name="subject"
                                    placeholder="e.g. Question about my bank letter"
                                    maxLength={200}
                                    {...invalid("subject")}
                                />
                            </FormField>
                        </>
                    )}

                    <FormField
                        id={fieldId("message")}
                        label={reply ? "Your reply *" : "Message *"}
                        error={errors.message}
                    >
                        <Textarea
                            id={fieldId("message")}
                            name="message"
                            rows={5}
                            maxLength={5000}
                            {...invalid("message")}
                        />
                    </FormField>

                    {sendError && (
                        <FormMessage variant="error">{sendError}</FormMessage>
                    )}

                    <div className="memo-dialog__actions">
                        <Button variant="secondary" onClick={close}>
                            Cancel
                        </Button>
                        <Button type="submit" wide disabled={sending}>
                            {sending
                                ? "Sending…"
                                : reply
                                  ? "Send reply"
                                  : "Send memo"}
                        </Button>
                    </div>
                </form>
            </dialog>
        </>
    );
}
