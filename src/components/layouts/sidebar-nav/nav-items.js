import {
    ChartColumn,
    createLucideIcon,
    FileText,
    ListChecks,
    History,
    MailPlus,
    User,
    Users,
} from "lucide-react";
import { ROUTES } from "@/lib/routes";

// Lucide's list-checks with a check on every row: three lines, three checkmarks, each check
// centred on its line (Lucide's own leaves the middle row unticked).
const ListChecksAll = createLucideIcon("list-checks-all", [
    ["path", { d: "M13 5h8", key: "line-1" }],
    ["path", { d: "M13 12h8", key: "line-2" }],
    ["path", { d: "M13 19h8", key: "line-3" }],
    ["path", { d: "m3 5 2 2 4-4", key: "check-1" }],
    ["path", { d: "m3 12 2 2 4-4", key: "check-2" }],
    ["path", { d: "m3 19 2 2 4-4", key: "check-3" }],
]);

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
            icon: ListChecksAll,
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
