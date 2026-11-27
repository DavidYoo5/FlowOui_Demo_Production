import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { ProfileForm } from "@/components/patterns/profile-form/ProfileForm";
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
            <ProfileForm profile={profile} />
        </>
    );
}
