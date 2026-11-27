import { notFound } from "next/navigation";
import { BackLink } from "@/components/layouts/back-link/BackLink";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { IntakeNav } from "@/components/patterns/intake-nav/IntakeNav";
import { IntakeStepProgress } from "@/components/patterns/intake-nav/IntakeStepProgress";
import { StepForm } from "@/components/patterns/step-form/StepForm";
import { INTAKE_CATEGORIES, INTAKE_STEPS } from "@/data/intake-steps";
import { ROUTES } from "@/lib/routes";
import "../intake-pages.css";

// URL of one intake step, e.g. /client/intake/legal-identity
const stepHref = (stepId) => `${ROUTES.client.intake}/${stepId}`;

// Every intake step, from one dynamic route: /client/intake/[step]
export default async function IntakeStepPage({ params }) {
    const { step: stepId } = await params;
    const index = INTAKE_STEPS.findIndex((step) => step.id === stepId);
    if (index === -1) notFound(); // unknown step id → 404

    const step = INTAKE_STEPS[index];
    const category = INTAKE_CATEGORIES.find((c) => c.id === step.category);
    const prev = INTAKE_STEPS[index - 1];
    const next = INTAKE_STEPS[index + 1];

    return (
        <div className="intake-page">
            <div className="intake-page__top">
                <BackLink href={ROUTES.client.intake}>My Intake</BackLink>
                <PageHeader
                    title="Your client intake"
                    subtitle={`Step ${index + 1} of ${INTAKE_STEPS.length} · ${category.label}`}
                    className="intake-page__header"
                />
            </div>

            <IntakeStepProgress />

            {/* Step list on the left (stacks above the form below 1024px), question card on the right */}
            <div className="intake-page__step-layout">
                <IntakeNav currentStepId={step.id} />
                <StepForm
                    step={step}
                    prevHref={prev && stepHref(prev.id)}
                    nextHref={
                        next ? stepHref(next.id) : ROUTES.client.intakeReview
                    }
                    exitHref={ROUTES.client.intake}
                />
            </div>
        </div>
    );
}
