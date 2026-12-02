"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Check, RotateCw, Sparkles, X } from "lucide-react";
import {
    decideDocumentScan,
    draftDocumentChanges,
    requestDocumentChanges,
    runDocumentScan,
} from "@/app/staff/review/actions";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { RequestChangesDialog } from "@/components/patterns/review/RequestChangesDialog";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/StatusPill";
import { cn } from "@/lib/utils";
import "./AiFindings.css";

const COMPARISON_LABEL = {
    match: "Matches",
    mismatch: "Doesn't match",
    unreadable: "Can't read",
    not_in_intake: "Not in intake",
};

// "AI review findings" on the staff document review page (BEM block: .ai-findings). Staff only.
// The first time a pending document with a file is opened, the AI check runs by itself; after that
// the saved result shows. Staff confirm a finding (then review the AI's draft change request before
// it's sent) or dismiss it. Nothing reaches the client unless staff send the request.
//   documentId   the document
//   scan         its document_scans row, or null when it hasn't been checked
//   canScan      there's a stored file to check
//   autoScan     run the check now if there's no result (pending documents only)
//   about        { title } for the Request changes dialog
export function AiFindings({ documentId, scan, canScan, autoScan, about }) {
    const [running, startRunning] = useTransition();
    const [deciding, startDeciding] = useTransition();
    const [error, setError] = useState("");
    const started = useRef(false);

    function run() {
        setError("");
        startRunning(async () => {
            const result = await runDocumentScan(documentId);
            if (!result.ok) setError(result.message);
        });
    }

    function decide(decision) {
        setError("");
        startDeciding(async () => {
            const result = await decideDocumentScan(documentId, decision);
            if (!result.ok) setError(result.message);
        });
    }

    // Check a new upload once, as soon as it's opened. The ref stops a second run when React
    // mounts the component twice in development.
    useEffect(() => {
        if (scan || !canScan || !autoScan || started.current) return;
        started.current = true;
        run();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const header = (pill) => (
        <div className="ai-findings__header">
            <StatusPill tone="info">Internal · Staff only</StatusPill>
            <h2 className="card__title ai-findings__title">
                <Sparkles aria-hidden className="ai-findings__icon" />
                AI review findings
            </h2>
            {pill}
        </div>
    );

    if (!canScan)
        return (
            <CustomCard className="ai-findings">
                {header()}
                <p className="review-page__muted">
                    There&apos;s no stored file, so the AI can&apos;t check this
                    upload.
                </p>
            </CustomCard>
        );

    if (running || (!scan && autoScan && !error))
        return (
            <CustomCard className="ai-findings">
                {header()}
                <p role="status" className="ai-findings__running">
                    Checking the document and comparing it with the intake… This
                    can take up to a minute.
                </p>
            </CustomCard>
        );

    if (!scan || scan.status === "failed")
        return (
            <CustomCard className="ai-findings">
                {header()}
                <FormMessage variant="error">
                    {error || scan?.error}
                </FormMessage>
                {!error && !scan && (
                    <p className="review-page__muted">
                        Not checked yet. The AI looks for cropped, unreadable or
                        expired pages and compares the details with the intake.
                    </p>
                )}
                <Button variant="secondary" onClick={run}>
                    {scan || error ? "Try the AI check again" : "Run AI check"}
                </Button>
            </CustomCard>
        );

    const { result, decision } = scan;
    const issues = result.issues ?? [];
    const comparison = result.comparison ?? [];
    const previous = result.previousRequest;
    // What changed since the previous version (replacements only; checks run before this
    // feature don't have it)
    const changed = result.changesFromPrevious;
    const hasIssues = issues.length > 0;
    const pill =
        decision === "confirmed" ? (
            <StatusPill tone="success">Confirmed by staff</StatusPill>
        ) : decision === "dismissed" ? (
            <StatusPill tone="muted">Dismissed by staff</StatusPill>
        ) : hasIssues ? (
            <StatusPill tone="warning">
                {issues.length} possible issue{issues.length === 1 ? "" : "s"}
            </StatusPill>
        ) : (
            <StatusPill tone="success">No issues</StatusPill>
        );

    return (
        <CustomCard className="ai-findings">
            {header(pill)}
            {result.summary && (
                <p className="ai-findings__summary">{result.summary}</p>
            )}

            {(changed?.summary || changed?.changes?.length > 0) && (
                <section className="ai-findings__section">
                    <h3 className="ai-findings__heading">
                        Changes from the previous version
                    </h3>
                    {changed.summary && (
                        <p className="ai-findings__text">{changed.summary}</p>
                    )}
                    {changed.changes.length > 0 && (
                        <ul className="ai-findings__changes">
                            {changed.changes.map((change, index) => (
                                <li key={index} className="ai-findings__change">
                                    <strong>
                                        {change.what}
                                        {change.page
                                            ? ` · Page ${change.page}`
                                            : ""}
                                    </strong>
                                    <span className="ai-findings__change-values">
                                        <span
                                            className={cn(
                                                "ai-findings__change-before",
                                                !change.before &&
                                                    "ai-findings__change-before--empty",
                                            )}
                                        >
                                            {change.before || "Not there"}
                                        </span>
                                        <ArrowRight aria-label="changed to" />
                                        <span className="ai-findings__change-after">
                                            {change.after || "Removed"}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}

            {issues.map((issue, index) => (
                <section key={index} className="ai-findings__section">
                    <h3 className="ai-findings__heading">
                        {decision === "confirmed"
                            ? "Issue confirmed by staff"
                            : issue.title}
                    </h3>
                    <p className="ai-findings__text">{issue.detail}</p>
                    {(issue.page || issue.location) && (
                        <p
                            className={cn(
                                "ai-findings__where",
                                `ai-findings__where--${issue.severity}`,
                            )}
                        >
                            <strong>
                                {issue.page
                                    ? `Page ${issue.page}`
                                    : "Whole file"}
                            </strong>
                            {issue.location && <span>{issue.location}</span>}
                        </p>
                    )}
                </section>
            ))}

            {previous && previous.addressed !== "not_applicable" && (
                <section className="ai-findings__section">
                    <h3 className="ai-findings__heading">
                        Previously flagged area
                    </h3>
                    <p className="ai-findings__text">
                        {previous.detail ||
                            (previous.addressed === "yes"
                                ? "This version fixes the earlier request."
                                : "This version doesn't fully fix the earlier request.")}
                    </p>
                </section>
            )}

            {comparison.length > 0 && (
                <section className="ai-findings__section">
                    <h3 className="ai-findings__heading">Intake comparison</h3>
                    <ul className="ai-findings__compare">
                        {comparison.map((row) => (
                            <li
                                key={row.field}
                                className={cn(
                                    "ai-findings__compare-row",
                                    `ai-findings__compare-row--${row.result}`,
                                )}
                            >
                                <span className="ai-findings__compare-field">
                                    {row.field}
                                </span>
                                <span className="ai-findings__compare-result">
                                    {COMPARISON_LABEL[row.result]}
                                </span>
                                {row.result === "mismatch" && (
                                    <span className="ai-findings__compare-values">
                                        Document: {row.document || "—"} ·
                                        Intake: {row.intake || "—"}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {!hasIssues && !decision && (
                <p className="ai-findings__note">
                    Awaiting staff review. Check the file yourself before
                    approving.
                </p>
            )}

            <FormMessage variant="error">{error}</FormMessage>

            {/* Staff's call on the finding: two equal buttons in a tinted box */}
            {hasIssues && !decision && (
                <div className="ai-findings__decide">
                    <p className="ai-findings__decide-title">
                        Is this finding right?
                    </p>
                    <div className="ai-findings__decide-buttons">
                        <Button
                            size="sm"
                            fullWidth
                            onClick={() => decide("confirmed")}
                            disabled={deciding}
                        >
                            <Check aria-hidden />
                            Confirm
                        </Button>
                        <Button
                            size="sm"
                            variant="secondary"
                            fullWidth
                            onClick={() => decide("dismissed")}
                            disabled={deciding}
                        >
                            <X aria-hidden />
                            Dismiss
                        </Button>
                    </div>
                </div>
            )}
            {decision === "confirmed" && (
                <div className="ai-findings__actions">
                    <RequestChangesDialog
                        action={requestDocumentChanges}
                        draftAction={draftDocumentChanges}
                        about={about}
                        fields={{ documentId }}
                        trigger="primary"
                        triggerLabel="Review draft request"
                        defaultMessage={result.draftMessage}
                        aiDraft={Boolean(result.draftMessage)}
                    />
                </div>
            )}

            {/* Under a divider: the reminder, and a small button to run the check again */}
            <div className="ai-findings__footer">
                <p className="ai-findings__footer-text">
                    AI findings can be wrong.
                </p>
                <Button
                    size="sm"
                    variant="secondary"
                    onClick={run}
                    disabled={running}
                >
                    <RotateCw aria-hidden />
                    Check again
                </Button>
            </div>
        </CustomCard>
    );
}
