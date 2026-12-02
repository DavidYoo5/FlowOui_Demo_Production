import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { RequestChangesDialog } from "@/components/patterns/review/RequestChangesDialog";
import { ReviewAnswers } from "@/components/patterns/review/ReviewAnswers";
import { Button } from "@/components/ui/Button";
import { DownloadButton } from "@/components/ui/DownloadButton";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { INTAKE_CATEGORIES } from "@/data/intake-steps";
import { ago } from "@/lib/format";
import { REVIEW_GUIDANCE, REVIEW_SCOPE_NOTE } from "@/lib/review-guidance";
import { getIntakeReview, listStaff } from "@/lib/review-queue";
import { ROUTES } from "@/lib/routes";
import { requireRole } from "@/lib/session";
import { cn } from "@/lib/utils";
import {
    completeIntakeReview,
    draftIntakeChanges,
    markSectionReviewed,
    requestIntakeChanges,
} from "../../actions";
import "@/components/patterns/review/Review.css";

export const metadata = { title: "Review intake · FlowOui Staff" };

// What the page says when the intake isn't waiting for review.
const STATE_NOTE = {
    draft: "This client hasn't sent their intake yet.",
    changes_required:
        "Changes were requested. This intake comes back to the queue when the client sends it again.",
    reviewed: "This intake review is complete.",
};

// Review one client's intake, a section at a time (?section=personal): check the answers against
// the guidance, add feedback on any answer, mark the section reviewed. When every section is
// checked, Complete intake review takes it out of the queue.
export default async function ReviewIntakePage({ params, searchParams }) {
    const { clientId } = await params;
    const { section } = await searchParams;
    const { supabase, user } = await requireRole("staff");
    const [review, staff] = await Promise.all([
        getIntakeReview(supabase, clientId),
        listStaff(supabase),
    ]);
    if (!review) notFound();
    const { client, application, answers, requests } = review;

    const status = application?.status ?? "draft";
    const pending = status === "submitted";
    const reviewedSections = application?.intake_reviewed_sections ?? [];
    const category =
        INTAKE_CATEGORIES.find((c) => c.id === section) ??
        INTAKE_CATEGORIES.find((c) => !reviewedSections.includes(c.id)) ??
        INTAKE_CATEGORIES[0];
    const sectionReviewed = reviewedSections.includes(category.id);
    const allReviewed = INTAKE_CATEGORIES.every((c) =>
        reviewedSections.includes(c.id),
    );
    const guidance = REVIEW_GUIDANCE[category.id];
    const clientName = client.full_name || client.email;
    const openRequests = (categoryId) =>
        requests.filter((r) => !r.resolved_at && r.category === categoryId)
            .length;
    const assignee =
        client.assigned_to === user.id
            ? "Assigned to you"
            : client.assigned_to
              ? `Assigned to ${staff[client.assigned_to]?.full_name || "a colleague"}`
              : "Unassigned";

    return (
        <>
            <PageHeader
                eyebrow={
                    <>
                        <Link
                            href={ROUTES.staff.review}
                            className="review-crumb"
                        >
                            Review queue
                        </Link>{" "}
                        / {clientName} · {client.application_ref}
                    </>
                }
                title="Review intake"
                subtitle={`${application?.submitted_at ? `Submitted ${ago(application.submitted_at)}` : "Not submitted"} · ${assignee}`}
            />

            {!pending && (
                <FormMessage variant="info" className="review-page__state">
                    {STATE_NOTE[status]}
                </FormMessage>
            )}

            <div className="review-page review-page--intake">
                <CustomCard>
                    <div>
                        <h2 className="card__title">Intake sections</h2>
                        <p className="review-page__muted">
                            {reviewedSections.length} of{" "}
                            {INTAKE_CATEGORIES.length} sections reviewed
                        </p>
                    </div>
                    <nav
                        aria-label="Intake sections"
                        className="review-sections"
                    >
                        {INTAKE_CATEGORIES.map((c) => (
                            <Link
                                key={c.id}
                                href={`${ROUTES.staff.reviewIntake(clientId)}?section=${c.id}`}
                                aria-current={
                                    c.id === category.id ? "page" : undefined
                                }
                                className={cn(
                                    "review-sections__link",
                                    c.id === category.id &&
                                        "review-sections__link--active",
                                )}
                            >
                                <span>{c.label}</span>
                                {openRequests(c.id) > 0 && (
                                    <span className="review-sections__flag">
                                        {openRequests(c.id)} requested
                                    </span>
                                )}
                                {reviewedSections.includes(c.id) && (
                                    <Check
                                        className="review-sections__check"
                                        aria-label="Reviewed"
                                    />
                                )}
                            </Link>
                        ))}
                    </nav>
                </CustomCard>

                <CustomCard className="review-page__answers">
                    <div>
                        <h2 className="card__title">
                            {category.label} details
                        </h2>
                        <p className="review-page__muted">
                            {sectionReviewed
                                ? "Reviewed"
                                : "Current section · Needs review"}
                        </p>
                    </div>
                    <ReviewAnswers
                        client={client}
                        category={category}
                        answers={answers}
                        requests={requests}
                        canRequest={status !== "draft"}
                    />
                </CustomCard>

                <CustomCard className="review-page__guide">
                    <div>
                        <h2 className="card__title">Review guidance</h2>
                        <p className="review-page__muted">{guidance.intro}</p>
                    </div>
                    <div className="review-tip">
                        <p className="review-tip__title">
                            {sectionReviewed
                                ? `${category.label} checked`
                                : guidance.check.title}
                        </p>
                        <p className="review-tip__body">
                            {guidance.check.body}
                        </p>
                        <p className="review-tip__note">
                            Requests are visible to the client beside the
                            affected answer.
                        </p>
                    </div>
                    <p className="review-page__muted">{REVIEW_SCOPE_NOTE}</p>
                    <div className="review-tip">
                        <p className="review-tip__title">Client intake PDF</p>
                        <p className="review-tip__note">
                            Case summary and all {INTAKE_CATEGORIES.length}{" "}
                            sections
                        </p>
                        {/* Small and full width so they fit the narrow guidance column */}
                        <DownloadButton
                            href={ROUTES.staff.intakePdf(clientId)}
                            className="button--sm button--full-width"
                        >
                            Download CIF
                        </DownloadButton>
                        <p className="review-tip__note">
                            Case package: the intake PDF and every approved
                            document, in one zip.
                        </p>
                        <DownloadButton
                            href={ROUTES.staff.casePackage(clientId)}
                            className="button--sm button--full-width"
                        >
                            Download case package
                        </DownloadButton>
                    </div>
                </CustomCard>
            </div>

            <div className="review-actions">
                <Button href={ROUTES.staff.review} variant="secondary">
                    Back to queue
                </Button>
                {status !== "draft" && (
                    <div className="review-actions__group">
                        <RequestChangesDialog
                            action={requestIntakeChanges}
                            draftAction={draftIntakeChanges}
                            about={{
                                title: `${clientName} · ${category.label}`,
                            }}
                            fields={{
                                clientId,
                                category: category.id,
                                label: category.label,
                            }}
                        />
                        {pending &&
                            (allReviewed ? (
                                <form
                                    action={completeIntakeReview.bind(
                                        null,
                                        clientId,
                                    )}
                                >
                                    <SubmitButton pendingLabel="Completing…">
                                        Complete intake review
                                    </SubmitButton>
                                </form>
                            ) : (
                                !sectionReviewed && (
                                    <form
                                        action={markSectionReviewed.bind(
                                            null,
                                            clientId,
                                            category.id,
                                        )}
                                    >
                                        <SubmitButton pendingLabel="Saving…">
                                            Mark section reviewed
                                        </SubmitButton>
                                    </form>
                                )
                            ))}
                    </div>
                )}
            </div>
        </>
    );
}
