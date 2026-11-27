import { AppShell } from "@/components/layouts/app-shell/AppShell";
import { requireRole } from "@/lib/session";
import { hasStaffUnreadMemos, latestActivityAt } from "@/lib/staff-data";
import { isActivityNew } from "@/lib/updates";
import "./staff.css";

// Every /staff page: signed-in staff only (clients are sent to /client).
export default async function StaffLayout({ children }) {
    const { supabase, profile } = await requireRole("staff");
    // Red dot on Updates & Memo: an unread client memo, or client activity they haven't seen.
    const [unreadMemos, latest] = await Promise.all([
        hasStaffUnreadMemos(supabase),
        latestActivityAt(supabase),
    ]);
    const staffUnread =
        unreadMemos || isActivityNew(latest, profile.activity_seen_at);
    return (
        <AppShell role="staff" profile={profile} staffUnread={staffUnread}>
            {children}
        </AppShell>
    );
}
