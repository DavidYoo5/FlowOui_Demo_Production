import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { ChecklistOverview } from "@/components/patterns/checklist-overview/ChecklistOverview";
import { ApplicationLabel } from "@/components/patterns/application-info/ApplicationInfo";

// ?tab=all | mine | review | done picks the filter (see CHECKLIST_TABS in lib/checklist.js).
export default async function ClientChecklistPage({ searchParams }) {
    const { tab } = await searchParams;
    return (
        <>
            <PageHeader
                title="Your document checklist"
                subtitle={<ApplicationLabel />}
            />
            <ChecklistOverview tab={tab} />
        </>
    );
}
