"use client";

import { ListChecks } from "lucide-react";
import { ProgressCard } from "@/components/patterns/progress-card/ProgressCard";
import { getChecklist } from "@/data/checklist-data";
import { getChecklistSummary } from "@/lib/checklist";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";

// Overview's "Document checklist" card with the real progress (once the client data has loaded).
// Badge: Not started (nothing uploaded) → In progress → Completed (every document approved).
export function ChecklistProgressCard() {
    const data = useClientData();
    if (!data) return null;
    const { status, summary } = getChecklistSummary(getChecklist(data));
    return (
        <ProgressCard
            icon={<ListChecks />}
            tone="sky"
            status={status}
            title="Document checklist"
            summary={summary}
            href={ROUTES.client.checklist}
        />
    );
}
