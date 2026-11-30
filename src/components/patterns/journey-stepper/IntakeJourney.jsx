"use client";

import { JourneyStepper } from "@/components/patterns/journey-stepper/JourneyStepper";
import { getChecklist } from "@/data/checklist-data";
import { getIntakeAnswers } from "@/data/intake-data";
import { getChecklistSummary } from "@/lib/checklist";
import { getIntakeProgress } from "@/lib/intake";
import { useClientData } from "@/data/client-data";

const JOURNEY_STEPS = [
    "Onboarding",
    "Intake",
    "Documents",
    "Validation",
    "Applying",
];

// The overview's journey, placed from saved progress: Intake (2) until every intake section is complete,
// Documents (3) until every document is approved, then Validation (4).
// Onboarding is behind the client once they can sign in.
// ponytail: stops at Validation until staff can mark the application as applied (staff screens).
export function IntakeJourney() {
    const data = useClientData();
    if (!data) return null;
    const { completeCategories, totalCategories } = getIntakeProgress(
        getIntakeAnswers(data),
    );
    const documents = getChecklistSummary(getChecklist(data));
    const currentStep =
        completeCategories < totalCategories
            ? 2
            : documents.status !== "complete"
              ? 3
              : 4;
    return <JourneyStepper steps={JOURNEY_STEPS} currentStep={currentStep} />;
}
