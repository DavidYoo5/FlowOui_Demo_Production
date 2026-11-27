import { AppShell } from "@/components/layouts/app-shell/AppShell";
import { requireRole } from "@/lib/session";
import "./staff.css";

// Every /staff page: signed-in staff only (clients are sent to /client).
export default async function StaffLayout({ children }) {
    const { profile } = await requireRole("staff");
    return (
        <AppShell role="staff" profile={profile}>
            {children}
        </AppShell>
    );
}
