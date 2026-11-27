import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { InvitationActions } from "@/components/patterns/case-form/InvitationActions";
import { InviteForm } from "@/components/patterns/case-form/InviteForm";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { CustomTable } from "@/components/patterns/data-table/CustomTable";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatDay } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { INVITATION_STATUS, listInvitations } from "@/lib/staff-data";
import { visaTypeLabel } from "@/lib/visa-types";

export const metadata = { title: "Invitations · FlowOui Staff" };

const COLUMNS = [
    { key: "invitee", header: "Client", width: "26%" },
    { key: "visa", header: "Visa type" },
    { key: "sent", header: "Sent" },
    { key: "status", header: "Status" },
    { key: "actions", header: "Actions", width: "20%" },
];

// Invite clients by email and follow up on invitations that haven't been accepted.
export default async function StaffInvitationsPage() {
    const { supabase } = await requireRole("staff");
    const invitations = await listInvitations(supabase);

    const rows = invitations.map((invite) => {
        const status = INVITATION_STATUS[invite.status];
        return {
            id: invite.id,
            pending: invite.status === "pending",
            invitee: (
                <span className="client-cell">
                    <span>{invite.full_name || "—"}</span>
                    <span className="client-cell__email">{invite.email}</span>
                </span>
            ),
            visa: visaTypeLabel(invite.visa_type, "Not assigned"),
            sent: (
                <span className="client-cell">
                    <span>{formatDay(invite.last_sent_at)}</span>
                    {invite.invited_by_profile?.full_name && (
                        <span className="client-cell__email">
                            by {invite.invited_by_profile.full_name}
                        </span>
                    )}
                </span>
            ),
            status: <StatusPill tone={status.tone}>{status.label}</StatusPill>,
            actions:
                invite.status === "pending" ? (
                    <InvitationActions
                        invitationId={invite.id}
                        email={invite.email}
                    />
                ) : invite.accepted_at ? (
                    <span className="staff-page__muted">
                        Joined {formatDay(invite.accepted_at)}
                    </span>
                ) : (
                    "—"
                ),
        };
    });

    return (
        <>
            <PageHeader
                title="Invitations"
                subtitle="Send a client a link to create their FlowOui account."
            />
            <div className="staff-page">
                <CustomCard title="Invite a client">
                    <p className="case-form__hint">
                        They get an email with a link to choose a password. The
                        link works for 24 hours; use Resend if it runs out.
                    </p>
                    <InviteForm />
                </CustomCard>

                <CustomCard title="Sent invitations">
                    <CustomTable
                        columns={COLUMNS}
                        rows={rows}
                        emptyMessage="No invitations sent yet"
                        highlightRow={(row) => row.pending}
                    />
                </CustomCard>
            </div>
        </>
    );
}
