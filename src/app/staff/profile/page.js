import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { DemoReset } from "@/components/patterns/demo-reset/DemoReset";
import { ProfileForm } from "@/components/patterns/profile-form/ProfileForm";
import { DEMO_STAFF_ID } from "@/lib/demo-reset";
import { requireRole } from "@/lib/session";

export const metadata = { title: "My Profile · FlowOui Staff" };

export default async function StaffProfilePage() {
    const { profile } = await requireRole("staff");
    return (
        <>
            <PageHeader
                title="My Profile"
                subtitle="Update your name, contact details and password."
            />
            <ProfileForm profile={profile}>
                {/* Only the demo staff account (Noah Patel) gets the demo reset */}
                {profile.id === DEMO_STAFF_ID && <DemoReset />}
            </ProfileForm>
        </>
    );
}
