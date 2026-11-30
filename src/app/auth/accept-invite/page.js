// Only for clients, through the link in the invitation email staff send from /staff/invitations.
import { AuthLayout } from "@/components/layouts/auth-layout/AuthLayout";
import { AcceptInviteForm } from "@/components/patterns/auth-forms/AcceptInviteForm";
import { getSession } from "@/lib/session";

export const metadata = { title: "Accept your invite · FlowOui" };

export default async function AcceptInvitePage() {
    const { user, profile } = await getSession();
    const invitee = user
        ? { email: user.email, fullName: profile?.full_name ?? "" }
        : null;
    return (
        <AuthLayout
            heroTitle="Your next step is clear"
            heroBody="See where your application stands and what needs your attention"
            title="Accept your invite"
            intro="Your case team invited you to FlowOui. Choose a password to get started."
        >
            <AcceptInviteForm invitee={invitee} />
        </AuthLayout>
    );
}
