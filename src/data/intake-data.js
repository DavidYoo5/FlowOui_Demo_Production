// Intake answers (intake_answers table, one row per step) and the application's intake status
// (applications table). Shape: { [stepId]: answer }, e.g. { "legal-identity": { lastName: "Kim", ... } }
// (see lib/intake.js).

import { getIntakeProgress } from "@/lib/intake";
import { currentData, mutate, supabase } from "./client-data";

export const getIntakeAnswers = (data) => data.answers;

// { savedAt, submittedAt, changesRequested, reviewed }
//   savedAt, submittedAt  ISO times of the last save and of submitting; missing until they happen.
//   When the case team asks for changes the intake counts as not submitted (submittedAt missing,
//   changesRequested true), so the client can edit and send it again.
//   reviewed  the case team finished checking it.
export const getIntakeMeta = (data) => {
    const status = data.application.status;
    return {
        savedAt: data.intakeSavedAt,
        submittedAt:
            status === "changes_required"
                ? undefined
                : (data.application.submitted_at ?? undefined),
        changesRequested: status === "changes_required",
        reviewed: status === "reviewed",
    };
};

export const getStepAnswer = (data, stepId) => data.answers[stepId] ?? {};

// What the case team asked to change, still open:
// [{ id, stepId, fieldName, category, label, message, createdByName, at }], oldest first.
export const getReviewRequests = (data) => data.reviewRequests ?? [];

// The open requests about one step: those on its answers, the whole step, or its whole section.
export const getStepRequests = (data, step) =>
    getReviewRequests(data).filter(
        (request) =>
            request.stepId === step.id ||
            (!request.stepId && request.category === step.category),
    );

// Replaces this step's answer; other steps stay as they are.
export async function saveStepAnswer(stepId, values) {
    const { answers, profile } = currentData();
    const progress = getIntakeProgress({
        ...answers,
        [stepId]: values,
    }).percent;
    const savedAt = new Date().toISOString();
    return mutate(
        (data) => ({
            ...data,
            answers: { ...data.answers, [stepId]: values },
            intakeSavedAt: savedAt,
            application: { ...data.application, progress },
        }),
        async () => {
            const db = supabase();
            const saved = await db.from("intake_answers").upsert({
                client_id: profile.id,
                step_id: stepId,
                answer: values,
                updated_at: savedAt,
            });
            if (saved.error) return saved;
            return db
                .from("applications")
                .update({ progress, intake_saved_at: savedAt })
                .eq("client_id", profile.id);
        },
    );
}

// Sends the intake to the case team (the database sets the status, see submit_intake()).
// Sending it again answers the case team's requests, so they're cleared.
export async function submitIntake() {
    const submittedAt = new Date().toISOString();
    return mutate(
        (data) => ({
            ...data,
            reviewRequests: [],
            application: {
                ...data.application,
                submitted_at: submittedAt,
                status: ["draft", "changes_required"].includes(
                    data.application.status,
                )
                    ? "submitted"
                    : data.application.status,
            },
        }),
        () => supabase().rpc("submit_intake"),
    );
}
