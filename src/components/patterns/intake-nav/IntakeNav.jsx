"use client";

import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { INTAKE_CATEGORIES, INTAKE_STEPS } from "@/data/intake-steps";
import { getIntakeAnswers } from "@/data/intake-data";
import {
    getCategoryProgress,
    getCategorySteps,
    getStepStatus,
} from "@/lib/intake";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";
import { cn } from "@/lib/utils";
import "./IntakeNav.css";

// Step list beside the question card (BEM block: .intake-nav): one collapsible row per section with
// its "done / total"; the current section is open and lists its steps (done = lime check,
// current = highlighted, upcoming = ring). Native <details> opens and closes without any JS.
// Reads saved answers, so it renders in the browser only.
export function IntakeNav({ currentStepId, className }) {
    const data = useClientData();
    if (!data) return null;
    const answers = getIntakeAnswers(data);
    const currentCategory = INTAKE_STEPS.find(
        (step) => step.id === currentStepId,
    )?.category;

    return (
        <nav
            aria-label="Intake sections"
            className={cn("intake-nav", className)}
        >
            <div className="intake-nav__intro">
                <h2 className="intake-nav__title">Intake sections</h2>
                <p className="intake-nav__count">
                    {INTAKE_CATEGORIES.length} sections · {INTAKE_STEPS.length}{" "}
                    steps
                </p>
            </div>

            <ul className="intake-nav__sections">
                {INTAKE_CATEGORIES.map((category) => {
                    const { done, total } = getCategoryProgress(
                        category.id,
                        answers,
                    );
                    const open = category.id === currentCategory;
                    return (
                        <li key={category.id} className="intake-nav__section">
                            <details
                                open={open}
                                className="intake-nav__details"
                            >
                                <summary
                                    className={cn(
                                        "intake-nav__summary",
                                        open && "intake-nav__summary--current",
                                    )}
                                >
                                    {category.label}
                                    <span className="intake-nav__progress">
                                        {done} / {total}
                                        <ChevronDown
                                            className="intake-nav__chevron"
                                            aria-hidden
                                        />
                                    </span>
                                </summary>
                                <ol className="intake-nav__steps">
                                    {getCategorySteps(category.id).map(
                                        (step) => {
                                            const complete =
                                                getStepStatus(
                                                    step,
                                                    answers[step.id],
                                                ) === "complete";
                                            const current =
                                                step.id === currentStepId;
                                            return (
                                                <li key={step.id}>
                                                    <Link
                                                        href={`${ROUTES.client.intake}/${step.id}`}
                                                        aria-current={
                                                            current
                                                                ? "step"
                                                                : undefined
                                                        }
                                                        className={cn(
                                                            "intake-nav__step",
                                                            current &&
                                                                "intake-nav__step--current",
                                                        )}
                                                    >
                                                        <StepMark
                                                            complete={complete}
                                                            current={current}
                                                        />
                                                        {step.title}
                                                    </Link>
                                                </li>
                                            );
                                        },
                                    )}
                                </ol>
                            </details>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

// 25px circle: lime check when done, blue ring with a dot when current, plain ring when upcoming.
function StepMark({ complete, current }) {
    if (complete) {
        return (
            <span className="intake-nav__mark intake-nav__mark--done">
                <Check strokeWidth={3} aria-label="Complete" />
            </span>
        );
    }
    return (
        <span
            className={cn(
                "intake-nav__mark",
                current && "intake-nav__mark--current",
            )}
        >
            {current && <span className="intake-nav__mark-dot" />}
        </span>
    );
}
