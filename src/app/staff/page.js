import Link from "next/link";
import {
    ArrowUpRight,
    BriefcaseBusiness,
    CalendarCheck,
    ClipboardCheck,
    Clock,
    FileCheck,
    MailPlus,
    Tag,
    Users,
} from "lucide-react";
import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { InviteClientButton } from "@/components/patterns/invite-button/InviteClientButton";
import { ClientTable } from "@/components/patterns/client-table/ClientTable";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { CustomTable } from "@/components/patterns/data-table/CustomTable";
import { StatsCard } from "@/components/patterns/stats-card/StatsCard";
import { Avatar } from "@/components/ui/Avatar";
import { StatusPill } from "@/components/ui/StatusPill";
import { TextLink } from "@/components/ui/TextLink";
import { ago, firstName, formatDay } from "@/lib/format";
import { listReviewItems, listStaff } from "@/lib/review-queue";
import { ROUTES } from "@/lib/routes";
import { requireRole } from "@/lib/session";
import {
    listClients,
    listInvitations,
    listMemosAwaitingReply,
} from "@/lib/staff-data";
import { visaTypeLabel } from "@/lib/visa-types";

export const metadata = { title: "Staff Overview · FlowOui" };

const QUEUE_COLUMNS = [
    { key: "client", header: "Client" },
    { key: "needs", header: "Needs review" },
    { key: "received", header: "Received" },
    { key: "action", header: "Action" },
];

const clientName = (client) => client.full_name || client.email;

// Staff home. First the signed-in staff member's own work: their cases, what's waiting for their
// review (oldest first), what they're waiting on clients for, and files ready for an RCIC.
// Then the whole team's view: team counts, memos waiting for a reply, newest clients, invitations.
export default async function StaffOverviewPage() {
    const { supabase, user, profile } = await requireRole("staff");
    const [clients, invitations, awaitingReply, staff] = await Promise.all([
        listClients(supabase),
        listInvitations(supabase),
        listMemosAwaitingReply(supabase),
        listStaff(supabase),
    ]);
    const reviewItems = await listReviewItems(supabase, staff);

    const myClients = clients.filter(
        (client) => client.assigned_to === user.id,
    );
    const myItems = reviewItems.filter((item) => item.assignedTo === user.id);
    const myQueue = myItems
        .filter((item) => item.pending)
        .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
    // Feedback sent and not answered yet: the client still has to send something back.
    const waitingOnClients = myItems
        .filter((item) => item.status === "changes")
        .sort((a, b) => (a.reviewedAt ?? "").localeCompare(b.reviewedAt ?? ""));
    const waitingClientCount = new Set(
        waitingOnClients.map((item) => item.client.id),
    ).size;
    // Every file waiting for an RCIC, whoever looks after it: any RCIC can pick it up.
    const readyForRcic = clients.filter(
        (client) => client.stage.id === "rcic_review",
    );
    const pending = invitations.filter((invite) => invite.status === "pending");
    const submitted = clients.filter((client) => client.intakeSubmittedAt);
    const needsVisa = clients.filter((client) => !client.visa_type);

    const queueRows = myQueue.slice(0, 8).map((item) => ({
        id: item.id,
        client: (
            <span className="client-cell">
                <span className="staff-home__name">
                    {clientName(item.client)}
                </span>
                <span className="client-cell__email">
                    {item.client.application_ref}
                </span>
            </span>
        ),
        needs: item.title,
        received: ago(item.receivedAt),
        action: (
            <TextLink href={item.href}>
                {item.action}
                <ArrowUpRight aria-hidden />
            </TextLink>
        ),
    }));

    return (
        <>
            <PageHeader
                title={`Your workspace, ${firstName(profile.full_name)}!`}
                subtitle="Have a wonderful day today!"
                actions={<InviteClientButton />}
            />
            <div className="staff-page">
                {/* Your own work */}
                <div className="staff-home__stats">
                    <StatsCard
                        icon={<BriefcaseBusiness />}
                        label="My active cases"
                        value={myClients.length}
                        hint="Clients assigned to you"
                    />
                    <StatsCard
                        icon={<ClipboardCheck />}
                        label="Awaiting my review"
                        value={myQueue.length}
                        hint="Intakes and documents from your clients"
                    />
                    <StatsCard
                        icon={<Clock />}
                        label="Waiting on clients"
                        value={waitingClientCount}
                        hint="Your clients who owe you changes"
                    />
                </div>
                {/* The whole team */}
                <div className="staff-home__stats staff-home__stats--team">
                    <StatsCard
                        icon={<Users />}
                        label="Clients"
                        value={clients.length}
                        hint="Everyone with a FlowOui account"
                    />
                    <StatsCard
                        icon={<FileCheck />}
                        label="Intakes submitted"
                        value={submitted.length}
                        hint="Clients who sent their intake"
                    />
                    <StatsCard
                        icon={<Tag />}
                        label="Need a visa type"
                        value={needsVisa.length}
                        hint="Assign one on the client's page"
                    />
                    <StatsCard
                        icon={<MailPlus />}
                        label="Pending invitations"
                        value={pending.length}
                        hint="Invited but not signed up yet"
                    />
                </div>

                <CustomCard
                    title="My review queue"
                    action={
                        <span className="staff-page__muted">Oldest first</span>
                    }
                >
                    <CustomTable
                        columns={QUEUE_COLUMNS}
                        rows={queueRows}
                        emptyMessage="Nothing from your clients is waiting for review."
                    />
                    {myQueue.length > queueRows.length && (
                        <TextLink
                            href={`${ROUTES.staff.review}?assigned=me`}
                            size="sm"
                        >
                            See all {myQueue.length} in the review queue
                            <ArrowUpRight aria-hidden />
                        </TextLink>
                    )}
                </CustomCard>

                <div className="staff-home__panels">
                    <CustomCard
                        title="Waiting on clients"
                        icon={<Clock />}
                        className="staff-home__panel"
                    >
                        {waitingOnClients.length === 0 ? (
                            <p className="staff-page__muted">
                                You&apos;re not waiting on any of your clients.
                            </p>
                        ) : (
                            <ul className="staff-home__list">
                                {waitingOnClients.slice(0, 4).map((item) => (
                                    <li
                                        key={item.id}
                                        className="staff-home__item"
                                    >
                                        <span className="staff-home__name">
                                            {clientName(item.client)}
                                        </span>
                                        <span className="staff-page__muted">
                                            {item.title} · Requested{" "}
                                            {item.reviewedAt
                                                ? ago(item.reviewedAt)
                                                : "earlier"}
                                        </span>
                                        <TextLink href={item.href} size="sm">
                                            View request
                                            <ArrowUpRight aria-hidden />
                                        </TextLink>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CustomCard>

                    <CustomCard
                        title="Ready for consultant review"
                        icon={<CalendarCheck />}
                        className="staff-home__panel"
                    >
                        {readyForRcic.length === 0 ? (
                            <p className="staff-page__muted">
                                No files are waiting for an RCIC.
                            </p>
                        ) : (
                            <ul className="staff-home__list">
                                {readyForRcic.slice(0, 4).map((client) => (
                                    <li
                                        key={client.id}
                                        className="staff-home__item"
                                    >
                                        <span className="staff-home__name">
                                            {clientName(client)}
                                        </span>
                                        <span className="staff-page__muted">
                                            {visaTypeLabel(client.visa_type)} ·
                                            Intake and documents approved
                                        </span>
                                        <TextLink
                                            href={ROUTES.staff.client(
                                                client.id,
                                            )}
                                            size="sm"
                                        >
                                            Open handoff
                                            <ArrowUpRight aria-hidden />
                                        </TextLink>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CustomCard>
                </div>

                <CustomCard
                    title="Waiting for your reply"
                    action={
                        <TextLink
                            href={`${ROUTES.staff.updates}?filter=waiting`}
                            size="sm"
                        >
                            Updates & Memo
                            <ArrowUpRight aria-hidden />
                        </TextLink>
                    }
                >
                    {awaitingReply.length === 0 ? (
                        <p className="staff-page__muted">
                            You&apos;re all caught up: no client memos are
                            waiting for an answer.
                        </p>
                    ) : (
                        <ul className="staff-page__list">
                            {awaitingReply.slice(0, 8).map((memo) => (
                                <li
                                    key={memo.id}
                                    className="staff-page__list-item"
                                >
                                    <Link
                                        href={`${ROUTES.staff.updates}?client=${memo.clientId}#memo-${memo.id}`}
                                        className="client-person"
                                    >
                                        <Avatar
                                            src={memo.client?.avatar_url}
                                            name={memo.client?.full_name}
                                        />
                                        <span className="client-cell client-cell--start client-person__text">
                                            <span className="client-cell__name">
                                                {memo.subject}
                                            </span>
                                            <span className="client-cell__email">
                                                {memo.client?.full_name ||
                                                    memo.client?.email}{" "}
                                                · {formatDay(memo.lastAt)}
                                            </span>
                                        </span>
                                    </Link>
                                    <StatusPill tone="warning">
                                        Waiting on you
                                    </StatusPill>
                                </li>
                            ))}
                        </ul>
                    )}
                </CustomCard>

                {/* Full width: the table needs 640px to stay readable, more than half a laptop screen */}
                <CustomCard
                    title="Newest clients"
                    action={
                        <TextLink href={ROUTES.staff.clients} size="sm">
                            All clients
                            <ArrowUpRight aria-hidden />
                        </TextLink>
                    }
                >
                    <ClientTable
                        clients={clients.slice(0, 5)}
                        emptyMessage="No clients yet. Invite your first client to get started."
                    />
                </CustomCard>

                <CustomCard
                    title="Waiting to join"
                    action={
                        <TextLink href={ROUTES.staff.invitations} size="sm">
                            Invitations
                            <ArrowUpRight aria-hidden />
                        </TextLink>
                    }
                >
                    {pending.length === 0 ? (
                        <p className="staff-page__muted">
                            No pending invitations.
                        </p>
                    ) : (
                        <ul className="staff-page__list">
                            {pending.slice(0, 6).map((invite) => (
                                <li
                                    key={invite.id}
                                    className="staff-page__list-item"
                                >
                                    <span className="client-cell client-cell--start">
                                        <span>
                                            {invite.full_name || invite.email}
                                        </span>
                                        <span className="client-cell__email">
                                            Sent{" "}
                                            {formatDay(invite.last_sent_at)}
                                        </span>
                                    </span>
                                    <StatusPill tone="info">Pending</StatusPill>
                                </li>
                            ))}
                        </ul>
                    )}
                </CustomCard>
            </div>
        </>
    );
}
