import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { StaffFeed } from "@/components/patterns/staff-feed/StaffFeed";
import { requireRole } from "@/lib/session";
import {
    listActivity,
    listClientChoices,
    listMemos,
    listStaffAvatars,
    matchesClient,
} from "@/lib/staff-data";

export const metadata = { title: "Updates & Memo · FlowOui Staff" };

// Staff Updates & Memo: every memo with every client plus what clients have been doing, newest
// first. ?filter=all | waiting | unread picks the tab; ?client=<id> shows one client, ?client=me
// the clients assigned to you;
// ?q= searches client name, email or application number; ?visa=<type> | none filters by visa type.
export default async function StaffUpdatesPage({ searchParams }) {
    const { filter, client, q, visa } = await searchParams;
    const search = typeof q === "string" ? q : "";
    const visaType = typeof visa === "string" ? visa : "";
    const { supabase, user, profile } = await requireRole("staff");
    // ?client=me: only the clients assigned to you, rather than one client.
    const mine = client === "me";
    const clientId =
        typeof client === "string" && client && !mine ? client : undefined;

    const [allMemos, allActivity, clients, staffAvatars] = await Promise.all([
        listMemos(supabase, { clientId }),
        listActivity(supabase, { clientId }),
        listClientChoices(supabase),
        listStaffAvatars(supabase),
    ]);
    const filters = {
        search,
        visa: visaType,
        assigned: mine ? "me" : "",
        me: user.id,
    };
    const memos = allMemos.filter((memo) =>
        matchesClient(memo.client, filters),
    );
    const activity = allActivity.filter((event) =>
        matchesClient(event.client, filters),
    );
    const waiting = new Set(
        memos
            .filter((memo) => memo.waitingOnStaff)
            .map((memo) => memo.clientId),
    ).size;

    return (
        <>
            <PageHeader
                title="Updates & Memo"
                subtitle={
                    waiting > 0
                        ? `${waiting} ${waiting === 1 ? "client is" : "clients are"} waiting for your reply.`
                        : "Your conversations with clients and what they've been doing, together."
                }
            />
            <StaffFeed
                memos={memos}
                activity={activity}
                clients={clients}
                staffAvatars={staffAvatars}
                me={user.id}
                activitySeenAt={profile.activity_seen_at}
                filter={typeof filter === "string" ? filter : "all"}
                clientId={clientId}
                mine={mine}
                search={search}
                visa={visaType}
            />
        </>
    );
}
