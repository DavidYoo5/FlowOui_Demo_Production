import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { InviteClientButton } from "@/components/patterns/invite-button/InviteClientButton";
import { StatsCard } from "@/components/patterns/stats-card/StatsCard";
import { ClientTable } from "@/components/patterns/client-table/ClientTable";
import { FilterBar } from "@/components/patterns/filter-bar/FilterBar";
import { ASSIGNED_OPTIONS } from "@/components/patterns/filter-bar/filter-options";
import { TextLink } from "@/components/ui/TextLink";
import { ROUTES } from "@/lib/routes";
import { requireRole } from "@/lib/session";
import { CLIENT_STAGES, listClients, matchesClient } from "@/lib/staff-data";
import { VISA_TYPES } from "@/lib/visa-types";

export const metadata = { title: "All clients · FlowOui Staff" };

const VISA_OPTIONS = [
    { value: "", label: "All visa types" },
    ...VISA_TYPES,
    { value: "none", label: "No visa type yet" },
];
const STATUS_OPTIONS = [
    { value: "", label: "All statuses" },
    ...Object.values(CLIENT_STAGES).map((stage) => ({
        value: stage.id,
        label: stage.label,
    })),
];

const text = (value) => (typeof value === "string" ? value : "");
const plural = (count) => `${count} ${count === 1 ? "client" : "clients"}`;

// The first counter follows the "Assigned to" filter
const ASSIGNED_COUNTER = {
    everyone: { label: "Clients", hint: "Everyone with a FlowOui account" },
    me: { label: "Assigned to me", hint: "Clients you look after" },
    unassigned: {
        label: "Not assigned yet",
        hint: "Clients without a case manager",
    },
};

// Every client. Filters in the URL: ?q= (name, email or application number), ?visa=, ?status=,
// ?assigned=everyone|me|unassigned.
export default async function StaffClientsPage({ searchParams }) {
    const params = await searchParams;
    const search = text(params.q).trim();
    const visa = text(params.visa);
    const status = text(params.status);
    const assigned = ASSIGNED_OPTIONS.some((o) => o.value === params.assigned)
        ? params.assigned
        : "everyone";
    const { supabase, user } = await requireRole("staff");
    const all = await listClients(supabase);
    const clients = all.filter(
        (client) =>
            matchesClient(client, { search, visa, assigned, me: user.id }) &&
            (!status || client.stage.id === status),
    );
    const filtered = Boolean(
        search || visa || status || assigned !== "everyone",
    );
    // First counter: everyone, my clients, or unassigned ones, matching the "Assigned to" filter
    // (but not the search, visa or status filters)
    const counter = ASSIGNED_COUNTER[assigned];
    const assignedCount = all.filter((client) =>
        matchesClient(client, { assigned, me: user.id }),
    ).length;
    // Counted over every client, whatever the filters show
    const needsVisa = all.filter((client) => !client.visa_type);

    return (
        <>
            <PageHeader
                title="All clients"
                subtitle="Open a client to assign their visa type and follow their progress."
                actions={<InviteClientButton />}
            />
            <div className="staff-page">
                <div className="staff-home__stats staff-home__stats--pair">
                    <StatsCard
                        compact
                        label={counter.label}
                        value={assignedCount}
                        hint={counter.hint}
                    />
                    <StatsCard
                        compact
                        label="Need a visa type"
                        value={needsVisa.length}
                        hint="Filter by “No visa type yet” to find them"
                    />
                </div>
                <FilterBar
                    action={ROUTES.staff.clients}
                    search={{
                        value: search,
                        label: "Search by client name, email or application number",
                        placeholder: "Search client name or application ID",
                    }}
                    filters={[
                        {
                            name: "assigned",
                            label: "Assigned to",
                            value: assigned,
                            options: ASSIGNED_OPTIONS,
                        },
                        {
                            name: "visa",
                            label: "Visa type",
                            value: visa,
                            options: VISA_OPTIONS,
                        },
                        {
                            name: "status",
                            label: "Status",
                            value: status,
                            options: STATUS_OPTIONS,
                        },
                    ]}
                />
                <p className="staff-page__muted">
                    {filtered ? (
                        <>
                            Showing {clients.length} of {plural(all.length)}.{" "}
                            <TextLink href={ROUTES.staff.clients} size="sm">
                                Clear filters
                            </TextLink>
                        </>
                    ) : (
                        "Highlighted rows don't have a visa type yet."
                    )}
                </p>
                <ClientTable
                    clients={clients}
                    emptyMessage={
                        filtered
                            ? "No clients match these filters."
                            : "No clients yet. Invite your first client to get started."
                    }
                />
            </div>
        </>
    );
}
