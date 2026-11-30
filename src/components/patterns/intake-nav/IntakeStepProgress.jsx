"use client";

import { ProgressBar } from "@/components/ui/ProgressBar";
import { getIntakeAnswers } from "@/data/intake-data";
import { getIntakeProgress } from "@/lib/intake";
import { useClientData } from "@/data/client-data";
import { cn } from "@/lib/utils";
import "./IntakeStepProgress.css";

// "7 of 25 steps   28%" over a progress bar, from the saved answers (BEM block: .step-progress). Browser only.
export function IntakeStepProgress({ className }) {
    const data = useClientData();
    if (!data) return null;
    const { doneSteps, totalSteps, percent } = getIntakeProgress(
        getIntakeAnswers(data),
    );
    const label = `${doneSteps} of ${totalSteps} steps`;
    return (
        <div className={cn("step-progress", className)}>
            <div className="step-progress__label">
                <span>{label}</span>
                <span className="step-progress__percent">{percent}%</span>
            </div>
            <ProgressBar value={percent} aria-label={label} />
        </div>
    );
}
