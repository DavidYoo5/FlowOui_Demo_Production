"use client";

import { useState, useTransition } from "react";
import { resendInvitation, revokeInvitation } from "@/app/staff/actions";
import { TextLink } from "@/components/ui/TextLink";
import "./InvitationActions.css";

// Resend / Revoke links for a pending invitation row (BEM block: .invitation-actions).
// The result shows under the links; the table refreshes itself after a change.
export function InvitationActions({ invitationId, email }) {
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState(null);

    function run(action) {
        setResult(null);
        startTransition(async () => {
            setResult(await action(invitationId));
        });
    }

    function handleRevoke() {
        if (
            window.confirm(
                `Revoke the invitation to ${email}? Their link will stop working.`,
            )
        ) {
            run(revokeInvitation);
        }
    }

    return (
        <div className="invitation-actions">
            <div className="invitation-actions__buttons">
                <TextLink
                    size="sm"
                    onClick={() => run(resendInvitation)}
                    disabled={pending}
                >
                    Resend
                </TextLink>
                <TextLink
                    size="sm"
                    variant="danger"
                    onClick={handleRevoke}
                    disabled={pending}
                >
                    Revoke
                </TextLink>
            </div>
            {pending && (
                <p role="status" className="invitation-actions__message">
                    Working…
                </p>
            )}
            {result && (
                <p
                    role={result.ok ? "status" : "alert"}
                    className={
                        result.ok
                            ? "invitation-actions__message"
                            : "invitation-actions__message invitation-actions__message--error"
                    }
                >
                    {result.message}
                </p>
            )}
        </div>
    );
}
