"use client";

import { FileText } from "lucide-react";
import { ProgressCard } from "@/components/patterns/progress-card/ProgressCard";
import { getIntakeAnswers } from "@/data/intake-data";
import { getIntakeProgress } from "@/lib/intake";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";

// Overview's "Client Intake" card with the real progress. Answers load in the browser,
// so this renders in the browser only.
// Badge: Not started → In progress as soon as anything is saved → Completed when every section is.
export function IntakeProgressCard() {
    const data = useClientData();
    if (!data) return null;

    const answers = getIntakeAnswers(data);
    const { completeCategories, totalCategories } = getIntakeProgress(answers);
    const started = Object.keys(answers).length > 0; // same rule as the intake dashboard
    const status =
        completeCategories === totalCategories
            ? "complete"
            : started
              ? "in_progress"
              : "not_started";

    return (
        <ProgressCard
            icon={<FileText />}
            tone="lime"
            status={status}
            title="Client Intake"
            summary={`${completeCategories} of ${totalCategories} sections completed`}
            href={ROUTES.client.intake}
        />
    );
}
