import { SideNavBar } from "@/components/layouts/sidebar-nav/SideNavBar";
import { staffRoleLabel } from "@/lib/staff-roles";
import { cn } from "@/lib/utils";
import { visaTypeLabel } from "@/lib/visa-types";
import "./AppShell.css";

// Shared shell for signed-in areas (BEM block: .app-shell): sidebar on the left, page content in <main>.
// Capped at the 1440px Figma frame and centred; stacks vertically below 1024px.
// `profile` (the signed-in user) shows their picture and name at the bottom of the sidebar, with
// their role under it for staff (Admin / RCIC) and their visa type for clients.
// `staffUnread`: a staff member has unread client memos (red dot on Updates & Memo).
export function AppShell({ role, profile, staffUnread, children, className }) {
    return (
        <div className={cn("app-shell", className)}>
            <SideNavBar
                role={role}
                staffUnread={staffUnread}
                // Only what the sidebar shows is sent to the browser.
                user={
                    profile && {
                        name: profile.full_name || profile.email,
                        avatarUrl: profile.avatar_url,
                        detail:
                            role === "staff"
                                ? staffRoleLabel(profile.job_title)
                                : visaTypeLabel(
                                      profile.visa_type,
                                      "Visa type not assigned yet",
                                  ),
                    }
                }
            />
            <main className="app-shell__main">{children}</main>
        </div>
    );
}
