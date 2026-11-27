import { AppShell } from "@/components/layouts/app-shell/AppShell";
import { requireRole } from "@/lib/session";
import { hasStaffUnreadMemos } from "@/lib/staff-data";
import "./staff.css";

// Every /staff page: signed-in staff only (clients are sent to /client).
export default async function StaffLayout({ children }) {
    const { supabase, profile } = await requireRole("staff");
    const staffUnread = await hasStaffUnreadMemos(supabase);
    return (
        <AppShell role="staff" profile={profile} staffUnread={staffUnread}>
            {children}
        </AppShell>
    );
}
