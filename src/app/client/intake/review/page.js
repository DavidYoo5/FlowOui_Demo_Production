import { BackLink } from "@/components/layouts/back-link/BackLink";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { IntakeReview } from "@/components/patterns/intake-review/IntakeReview";
import { ROUTES } from "@/lib/routes";
import "../intake-pages.css";

// /client/intake/review — a fixed folder, so it wins over the [step] route.
export default function IntakeReviewPage() {
    return (
        <div className="intake-page">
            <div className="intake-page__top">
                <BackLink href={ROUTES.client.intake}>My Intake</BackLink>
                <PageHeader
                    title="Check your answers"
                    subtitle="Look over each section, then confirm and send your intake to your case team."
                    className="intake-page__header"
                />
            </div>
            <IntakeReview />
        </div>
    );
}
