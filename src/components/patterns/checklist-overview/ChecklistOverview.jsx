"use client";

import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, CircleAlert } from "lucide-react";
import { CustomTable } from "@/components/patterns/data-table/CustomTable";
import { FilterButton } from "@/components/patterns/filter-button/FilterButton";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getChecklist } from "@/data/checklist-data";
import {
    CHECKLIST_STATUS,
    CHECKLIST_TABS,
    getChecklistSummary,
    canUploadItem,
    isYourAction,
} from "@/lib/checklist";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";
import "./ChecklistOverview.css";
import { TextLink } from "@/components/ui/TextLink";

const COLUMNS = [
    { key: "requirement", header: "Requirement", width: "31%" },
    { key: "status", header: "Status" },
    { key: "nextBy", header: "Next action by" },
    { key: "action", header: "Action" },
];

// Status with its mark: lime check when completed, alert icon when it's the client's turn.
function StatusCell({ status }) {
    return (
        <span className="checklist-overview__status">
            {status === "approved" && (
                <span className="checklist-overview__status-check">
                    <Check strokeWidth={3} aria-hidden />
                </span>
            )}
            {(status === "required" || status === "changes_required") && (
                <CircleAlert
                    className="checklist-overview__status-alert"
                    aria-hidden
                />
            )}
            {CHECKLIST_STATUS[status].label}
        </span>
    );
}

// Document checklist page body (BEM block: .checklist-overview): progress, what needs attention,
// tabs and the table. `tab` comes from the URL (?tab=mine), so the chosen tab survives a refresh.
// Renders once the client's data has loaded (data/checklist-data.js).
export function ChecklistOverview({ tab }) {
    const router = useRouter();
    const data = useClientData();
    if (!data) return null;

    const items = getChecklist(data);
    const { completed, total, percent, changes, toUpload } =
        getChecklistSummary(items);
    const attention = changes + toUpload;
    const activeTab =
        CHECKLIST_TABS.find((t) => t.id === tab) ?? CHECKLIST_TABS[0];

    const rows = items.filter(activeTab.matches).map((item) => ({
        id: item.id,
        yours: isYourAction(item),
        requirement: item.label,
        status: <StatusCell status={item.status} />,
        nextBy: CHECKLIST_STATUS[item.status].nextBy,
        action: (
            <TextLink href={`${ROUTES.client.checklist}/${item.id}`}>
                {canUploadItem(item) && !item.fileName
                    ? "Upload file"
                    : "View file"}
                <ArrowUpRight aria-hidden />
            </TextLink>
        ),
    }));

    return (
        <div className="checklist-overview">
            <div className="checklist-overview__summary">
                <section className="checklist-overview__panel">
                    <h2 className="checklist-overview__panel-title">
                        {completed} of {total} requirements completed
                    </h2>
                    <div className="checklist-overview__progress-label">
                        <span>Reviewed and completed by your case team</span>
                        <span className="checklist-overview__percent">
                            {percent}%
                        </span>
                    </div>
                    <ProgressBar
                        value={percent}
                        size="lg"
                        aria-label="Requirements completed"
                    />
                    <p className="checklist-overview__note">
                        Uploaded files still need review before a requirement is
                        completed.
                    </p>
                </section>

                <section className="checklist-overview__panel checklist-overview__panel--attention">
                    <h2 className="checklist-overview__panel-title">
                        {/* Red dot right before the count */}
                        {attention > 0 && (
                            <span
                                aria-hidden
                                className="checklist-overview__dot"
                            />
                        )}
                        {attention > 0
                            ? `${attention} ${attention === 1 ? "Document needs" : "Documents need"} your attention`
                            : "You're all caught up"}
                    </h2>
                    <p className="checklist-overview__hint">
                        {attention > 0
                            ? "Review the highlighted items below"
                            : "Nothing needs your action right now."}
                    </p>
                    {attention > 0 && (
                        <ul className="checklist-overview__attention-list">
                            {changes > 0 && (
                                <li>
                                    {changes}{" "}
                                    {changes === 1 ? "requires" : "require"}{" "}
                                    changes
                                </li>
                            )}
                            {toUpload > 0 && (
                                <li>
                                    {toUpload} still{" "}
                                    {toUpload === 1 ? "needs" : "need"} to be
                                    uploaded
                                </li>
                            )}
                        </ul>
                    )}
                </section>
            </div>

            <div
                role="group"
                aria-label="Filter documents"
                className="checklist-overview__filters"
            >
                {CHECKLIST_TABS.map((t) => (
                    <FilterButton
                        key={t.id}
                        label={t.label}
                        count={items.filter(t.matches).length}
                        active={t.id === activeTab.id}
                        onClick={() =>
                            router.replace(
                                `${ROUTES.client.checklist}?tab=${t.id}`,
                                { scroll: false },
                            )
                        }
                    />
                ))}
            </div>

            <CustomTable
                columns={COLUMNS}
                rows={rows}
                emptyMessage="Nothing here."
                highlightRow={(row) => row.yours}
            />
        </div>
    );
}
