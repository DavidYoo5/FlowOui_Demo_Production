"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Pencil } from "lucide-react";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { INTAKE_CATEGORIES } from "@/data/intake-steps";
import {
    getIntakeAnswers,
    getIntakeMeta,
    getReviewRequests,
    submitIntake,
} from "@/data/intake-data";
import { ReviewRequestNote } from "@/components/patterns/review-request/ReviewRequestNote";
import {
    getCategorySteps,
    getIntakeProgress,
    getNextIncompleteStep,
} from "@/lib/intake";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";
import { StepAnswers } from "./IntakeAnswers";
import "./IntakeReview.css";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { TextLink } from "@/components/ui/TextLink";

const stepHref = (stepId) => `${ROUTES.client.intake}/${stepId}`;

// Review & submit (BEM block: .intake-review): every section's answers (read-only, with Edit links),
// then the declaration and Submit. Submit stays disabled until every step is complete and the
// declaration is ticked. Browser only.
export function IntakeReview() {
    const data = useClientData();
    if (!data) return null;
    return (
        <IntakeReviewContent
            answers={getIntakeAnswers(data)}
            submittedAt={getIntakeMeta(data).submittedAt}
            requests={getReviewRequests(data)}
        />
    );
}

function IntakeReviewContent({ answers, submittedAt, requests }) {
    const router = useRouter();
    const [confirmed, setConfirmed] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");
    const { doneSteps, totalSteps } = getIntakeProgress(answers);
    const remaining = totalSteps - doneSteps;
    const next = getNextIncompleteStep(answers);

    async function handleSubmit(event) {
        event.preventDefault();
        setSubmitting(true);
        setSubmitError("");
        try {
            await submitIntake();
            router.push(ROUTES.client.intake);
        } catch (error) {
            setSubmitError(error.message);
            setSubmitting(false);
        }
    }

    return (
        <div className="intake-review">
            {requests.length > 0 && (
                <div className="intake-review__banner intake-review__banner--warning">
                    <CircleAlert
                        className="intake-review__banner-icon"
                        aria-hidden
                    />
                    <span className="intake-review__banner-text">
                        Your case team asked for{" "}
                        {requests.length === 1
                            ? "a change"
                            : `${requests.length} changes`}
                        . Update the answers marked below, then submit your
                        intake again.
                    </span>
                </div>
            )}

            {submittedAt ? (
                <p className="intake-review__banner">
                    Submitted on{" "}
                    {new Date(submittedAt).toLocaleDateString("en-CA", {
                        dateStyle: "long",
                    })}
                    . Your case team has your answers.
                </p>
            ) : (
                remaining > 0 && (
                    <div className="intake-review__banner intake-review__banner--warning">
                        <CircleAlert
                            className="intake-review__banner-icon"
                            aria-hidden
                        />
                        <span className="intake-review__banner-text">
                            {remaining} {remaining === 1 ? "step" : "steps"}{" "}
                            still to complete before you can submit.
                        </span>
                        <TextLink href={stepHref(next.id)}>
                            Continue with {next.title}
                        </TextLink>
                    </div>
                )
            )}

            {INTAKE_CATEGORIES.map((category) => (
                <CustomCard key={category.id} title={category.label}>
                    {getCategorySteps(category.id).map((step) => (
                        <section key={step.id} className="intake-review__step">
                            <div className="intake-review__step-header">
                                <h3 className="intake-review__step-title">
                                    {step.title}
                                </h3>
                                {!submittedAt && (
                                    <TextLink
                                        href={stepHref(step.id)}
                                        size="sm"
                                    >
                                        <Pencil aria-hidden />
                                        Edit
                                        <span className="visually-hidden">
                                            {" "}
                                            {step.title}
                                        </span>
                                    </TextLink>
                                )}
                            </div>
                            {requests
                                .filter(
                                    (request) =>
                                        request.stepId === step.id ||
                                        (!request.stepId &&
                                            request.category === step.category),
                                )
                                .map((request) => (
                                    <ReviewRequestNote
                                        key={request.id}
                                        request={request}
                                        showLabel
                                    />
                                ))}
                            <StepAnswers
                                step={step}
                                answer={answers[step.id]}
                            />
                        </section>
                    ))}
                </CustomCard>
            ))}

            {!submittedAt && (
                <form
                    onSubmit={handleSubmit}
                    className="intake-review__declaration"
                >
                    <h2 className="intake-review__declaration-title">
                        Declaration
                    </h2>
                    <div className="intake-review__confirm">
                        <Checkbox
                            id="declaration"
                            checked={confirmed}
                            onChange={(event) =>
                                setConfirmed(event.target.checked)
                            }
                            className="intake-review__checkbox"
                        />
                        <label
                            htmlFor="declaration"
                            className="intake-review__confirm-label"
                        >
                            I confirm that the information I have given is true,
                            complete and correct.
                        </label>
                    </div>
                    {submitError && (
                        <FormMessage variant="error">{submitError}</FormMessage>
                    )}
                    <Button
                        type="submit"
                        disabled={remaining > 0 || !confirmed || submitting}
                        wide
                        className="intake-review__submit"
                    >
                        {submitting ? "Submitting…" : "Submit my intake"}
                    </Button>
                </form>
            )}
        </div>
    );
}
