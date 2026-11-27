"use client";

import { CircleAlert } from "lucide-react";
import { useClientDataState } from "@/data/client-data";
import { TextLink } from "@/components/ui/TextLink";
import { ROUTES } from "@/lib/routes";
import "./ClientDataStatus.css";

// Above every client page (BEM block: .data-status): "Loading…" while the client's data loads,
// and what went wrong if it can't (signed out, wrong account type). Nothing once it has loaded.
// The page's own cards stay empty until then, so this is what explains the gap.
export function ClientDataStatus() {
    const { status, message } = useClientDataState();

    if (status === "ready") return null;

    if (status === "idle" || status === "loading") {
        return (
            <p role="status" className="data-status data-status--loading">
                Loading your information…
            </p>
        );
    }

    return (
        <div role="alert" className="data-status data-status--error">
            <CircleAlert className="data-status__icon" aria-hidden />
            <span className="data-status__message">
                {status === "signed-out"
                    ? "Your session has ended. Sign in again to continue."
                    : message}
            </span>
            {status === "signed-out" ? (
                <TextLink href={ROUTES.signIn}>Sign in</TextLink>
            ) : (
                <TextLink onClick={() => window.location.reload()}>
                    Try again
                </TextLink>
            )}
        </div>
    );
}
