import { AppShell } from "@/components/layouts/app-shell/AppShell";
import { ClientDataStatus } from "@/components/patterns/client-data-status/ClientDataStatus";
import { requireRole } from "@/lib/session";

// Every /client page: signed-in clients only (staff are sent to /staff).
export default async function ClientLayout({ children }) {
    const { profile } = await requireRole("client");
    return (
        <AppShell role="client" profile={profile}>
            <ClientDataStatus />
            {children}
        </AppShell>
    );
}
