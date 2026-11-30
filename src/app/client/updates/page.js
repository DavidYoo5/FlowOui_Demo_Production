import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { UpdatesFeed } from "@/components/patterns/updates-feed/UpdatesFeed";

// ?filter=all | memos | updates | action | unread picks the tab (see FEED_FILTERS in lib/updates.js).
export default async function ClientUpdatesPage({ searchParams }) {
    const { filter } = await searchParams;
    return (
        <>
            <PageHeader
                title="Updates & Memo"
                subtitle="Your conversations and case activity, together."
            />
            <UpdatesFeed filter={filter} />
        </>
    );
}
