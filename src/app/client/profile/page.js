import { PageHeader } from "@/components/layouts/page-header/PageHeader";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { FactList } from "@/components/patterns/fact-list/FactList";
import { ProfileForm } from "@/components/patterns/profile-form/ProfileForm";
import { formatDate } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { visaTypeLabel } from "@/lib/visa-types";

export const metadata = { title: "My Profile · FlowOui" };

// The client edits their own contact details and password. Application facts are read-only:
// the case team sets them (staff client page).
export default async function ClientProfilePage() {
    const { profile } = await requireRole("client");
    const facts = [
        ["Application number", profile.application_ref ?? "—"],
        ["Visa type", visaTypeLabel(profile.visa_type)],
        ["Due date", formatDate(profile.due_date)],
        ["Member since", formatDate(profile.created_at)],
    ];
    return (
        <>
            <PageHeader
                title="My Profile"
                subtitle="Keep your contact details up to date so your case team can reach you."
            />
            <ProfileForm profile={profile}>
                <CustomCard title="Your application">
                    <FactList facts={facts} />
                </CustomCard>
            </ProfileForm>
        </>
    );
}
