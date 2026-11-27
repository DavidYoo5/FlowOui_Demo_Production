"use client";

import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { SectionRow } from "@/components/patterns/section-row/SectionRow";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { INTAKE_CATEGORIES } from "@/data/intake-steps";
import {
    getIntakeAnswers,
    getIntakeMeta,
    getReviewRequests,
} from "@/data/intake-data";
import { getFirstName } from "@/data/session-user";
import { visaTypeLabel } from "@/lib/visa-types";
import {
    getCategorySteps,
    getCategoryStatus,
    getIntakeProgress,
    getNextIncompleteStep,
    getStepStatus,
    STATUS_LABEL,
} from "@/lib/intake";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";
import "./IntakeDashboard.css";

// URL of one intake step, e.g. /client/intake/legal-identity
const stepHref = (stepId) => `${ROUTES.client.intake}/${stepId}`;

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

// "Last saved 5 minutes ago" / "Last saved yesterday"
function lastSavedLabel(savedAt) {
    if (!savedAt) return "Nothing saved yet";
    const minutes = Math.round((new Date(savedAt) - Date.now()) / 60000); // negative = in the past
    if (minutes > -1) return "Last saved just now";
    if (minutes > -60)
        return `Last saved ${relativeTime.format(minutes, "minute")}`;
    if (minutes > -60 * 24)
        return `Last saved ${relativeTime.format(Math.round(minutes / 60), "hour")}`;
    return `Last saved ${relativeTime.format(Math.round(minutes / 1440), "day")}`;
}

// Hero card copy and button for where the client is: not started, partway, all filled in,
// sent, reviewed, or sent back with changes to make.
function heroFor({
    started,
    next,
    completed,
    submittedAt,
    reviewed,
    requests,
}) {
    if (requests.length) {
        const first = requests[0];
        return {
            eyebrow: "Changes requested",
            title: "Your case team asked for changes.",
            body: `Update ${requests.length === 1 ? "the answer" : `the ${requests.length} answers`} they marked, then submit your intake again.`,
            href: first.stepId
                ? stepHref(first.stepId)
                : ROUTES.client.intakeReview,
            action: "See what to change",
        };
    }
    if (submittedAt && reviewed) {
        return {
            eyebrow: "Reviewed",
            title: "Your case team has checked your intake.",
            body: "Every section has been reviewed. Your case team will be in touch about the next steps.",
            href: ROUTES.client.intakeReview,
            action: "View my intake",
        };
    }
    if (submittedAt) {
        return {
            eyebrow: "Submitted",
            title: "Your intake is with your case team.",
            body: "Your case team will review your answers and let you know if anything needs changing.",
            href: ROUTES.client.intakeReview,
            action: "View my submitted intake",
        };
    }
    if (!started) {
        return {
            eyebrow: "Your client intake",
            title: "Your next step starts here",
            body: "Tell us about yourself, one section at a time. Save your progress and come back whenever you're ready.",
            href: stepHref(next.id),
            action: "Start my intake",
        };
    }
    if (next) {
        const nextCategory = INTAKE_CATEGORIES.find(
            (category) => category.id === next.category,
        );
        const done = completed.map((category) => category.label).join(", ");
        return {
            eyebrow: "Continue where you left off",
            title: `Let's finish your ${nextCategory.label.toLowerCase()} details.`,
            body: completed.length
                ? `Your ${done} ${completed.length === 1 ? "section is" : "sections are"} complete. Next, ${nextCategory.label.toLowerCase()}.`
                : "Your answers so far are saved. Pick up with the next question.",
            href: stepHref(next.id),
            action: "Continue my intake",
        };
    }
    return {
        eyebrow: "All sections complete",
        title: "Ready to review and submit.",
        body: "Check your answers once more, then confirm the declaration to send them to your case team.",
        href: ROUTES.client.intakeReview,
        action: "Review and submit",
    };
}

// Intake dashboard (BEM block: .intake-dashboard): welcome header, hero with the next action,
// progress card and the 8 sections. Renders once the saved answers have loaded (data/intake-data.js).
export function IntakeDashboard() {
    const data = useClientData();
    if (!data) return null;
    return (
        <IntakeDashboardContent
            answers={getIntakeAnswers(data)}
            {...getIntakeMeta(data)}
            requests={getReviewRequests(data)}
            profile={data.profile}
        />
    );
}

function IntakeDashboardContent({
    answers,
    savedAt,
    submittedAt,
    reviewed,
    requests,
    profile,
}) {
    const progress = getIntakeProgress(answers);
    const next = getNextIncompleteStep(answers);
    const started = Object.keys(answers).length > 0;
    const completed = INTAKE_CATEGORIES.filter(
        (category) => getCategoryStatus(category.id, answers) === "complete",
    );
    const hero = heroFor({
        started,
        next,
        completed,
        submittedAt,
        reviewed,
        requests,
    });
    const sectionPercent = Math.round(
        (progress.completeCategories / progress.totalCategories) * 100,
    );

    return (
        <div className="intake-dashboard">
            <PageHeader
                eyebrow={`My Intake · ${visaTypeLabel(profile.visa_type, "Visa type not assigned yet")}`}
                title={`${started ? "Welcome back" : "Welcome"}, ${getFirstName(profile)}`}
                subtitle={
                    started
                        ? "Your saved answers are ready when you are."
                        : "Complete your intake at your own pace. We'll guide you through each section."
                }
                className="intake-dashboard__header"
            />

            <div className="intake-dashboard__top">
                <section className="intake-dashboard__hero">
                    <p className="intake-dashboard__hero-eyebrow">
                        {hero.eyebrow}
                    </p>
                    <h2 className="intake-dashboard__hero-title">
                        {hero.title}
                    </h2>
                    <p className="intake-dashboard__hero-body">{hero.body}</p>
                    <Button
                        href={hero.href}
                        className="intake-dashboard__hero-button"
                    >
                        {hero.action}
                        <ArrowUpRight
                            className="intake-dashboard__hero-icon"
                            aria-hidden
                        />
                    </Button>
                </section>

                <CustomCard title="Your intake progress">
                    <div className="intake-dashboard__progress-label">
                        <span>
                            {progress.completeCategories} of{" "}
                            {progress.totalCategories} sections complete
                        </span>
                        <span>{sectionPercent}%</span>
                    </div>
                    <ProgressBar
                        value={sectionPercent}
                        aria-label="Intake progress"
                    />
                    <p className="intake-dashboard__saved">
                        {lastSavedLabel(savedAt)}
                    </p>
                    <hr className="intake-dashboard__divider" />
                    <p className="intake-dashboard__note">
                        You&apos;ll have a chance to review everything before
                        submitting.
                    </p>
                </CustomCard>
            </div>

            <CustomCard title="Your sections">
                <p className="intake-dashboard__sections-hint">
                    Open any section to continue or edit
                </p>
                {/* Two columns filled top to bottom: 1–4 on the left, 5–8 on the right */}
                <div className="intake-dashboard__sections">
                    {INTAKE_CATEGORIES.map((category, index) => {
                        const status = getCategoryStatus(category.id, answers);
                        const steps = getCategorySteps(category.id);
                        // Open the section at its first unfinished step (or its first step once complete)
                        const resume =
                            steps.find(
                                (step) =>
                                    getStepStatus(step, answers[step.id]) !==
                                    "complete",
                            ) ?? steps[0];
                        const isNext =
                            started && category.id === next?.category;
                        return (
                            <SectionRow
                                key={category.id}
                                href={stepHref(resume.id)}
                                number={index + 1}
                                title={category.label}
                                status={
                                    isNext
                                        ? `${STATUS_LABEL[status]} · Continue here`
                                        : STATUS_LABEL[status]
                                }
                                complete={status === "complete"}
                            />
                        );
                    })}
                </div>
            </CustomCard>
        </div>
    );
}
