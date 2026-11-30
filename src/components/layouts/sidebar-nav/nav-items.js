import {
    ChartColumn,
    FileText,
    ListChecks,
    History,
    MailPlus,
    User,
    Users,
} from "lucide-react";
import { ROUTES } from "@/lib/routes";

// Nav config per role. Lives next to SideNavBar (a client component) because
// icon components can't be passed as props from a server layout.
// To add a page: add the route to lib/routes.js, add an item here, create the page.js.
export const NAV_ITEMS = {
    client: [
        { label: "Overview", href: ROUTES.client.overview, icon: ChartColumn },
        { label: "My Intake", href: ROUTES.client.intake, icon: FileText },
        {
            label: "Document Checklist",
            href: ROUTES.client.checklist,
            icon: ListChecks,
        },
        { label: "Updates & Memo", href: ROUTES.client.updates, icon: History },
        { label: "My Profile", href: ROUTES.client.profile, icon: User },
    ],
    staff: [
        { label: "Overview", href: ROUTES.staff.overview, icon: ChartColumn },
        { label: "All clients", href: ROUTES.staff.clients, icon: Users },
        { label: "Review queue", href: ROUTES.staff.review, icon: ListChecks },
        {
            label: "Updates & Memo",
            href: ROUTES.staff.updates,
            icon: History,
        },
        {
            label: "Invitations",
            href: ROUTES.staff.invitations,
            icon: MailPlus,
        },
        { label: "My Profile", href: ROUTES.staff.profile, icon: User },
    ],
};
