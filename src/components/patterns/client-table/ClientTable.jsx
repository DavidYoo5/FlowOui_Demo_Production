import Link from "next/link";
import { CustomTable } from "@/components/patterns/data-table/CustomTable";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusPill } from "@/components/ui/StatusPill";
import { ROUTES } from "@/lib/routes";
import { visaTypeLabel } from "@/lib/visa-types";

const COLUMNS = [
    { key: "client", header: "Client", width: "28%" },
    { key: "visa", header: "Visa type" },
    { key: "intake", header: "Intake", width: "18%" },
    { key: "documents", header: "Documents" },
    { key: "stage", header: "Status" },
];

// Staff table of clients (lib/staff-data.js summaries): picture (or initials), name and email,
// linking to the client's page.
// Rows with no visa type yet get the blue tint, so they're easy to spot.
export function ClientTable({ clients, emptyMessage = "No clients yet" }) {
    const rows = clients.map((client) => ({
        id: client.id,
        needsVisa: !client.visa_type,
        client: (
            <Link
                href={ROUTES.staff.client(client.id)}
                className="client-person"
            >
                <Avatar src={client.avatar_url} name={client.full_name} />
                <span className="client-cell client-cell--start client-person__text">
                    <span className="client-cell__name">
                        {client.full_name || "Name not given"}
                    </span>
                    <span className="client-cell__email">{client.email}</span>
                </span>
            </Link>
        ),
        visa: visaTypeLabel(client.visa_type, "Not assigned"),
        intake: (
            <span className="staff-progress">
                <ProgressBar
                    value={client.intakePercent}
                    aria-label={`Intake ${client.intakePercent}% complete`}
                />
                <span className="staff-progress__value">
                    {client.intakePercent}%
                </span>
            </span>
        ),
        documents: `${client.documentsUploaded} / ${client.documentsTotal}`,
        stage: (
            <StatusPill tone={client.stage.tone}>
                {client.stage.label}
            </StatusPill>
        ),
    }));
    return (
        <CustomTable
            columns={COLUMNS}
            rows={rows}
            emptyMessage={emptyMessage}
            highlightRow={(row) => row.needsVisa}
        />
    );
}
