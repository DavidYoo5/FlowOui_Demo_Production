// Create a client account. Staff accounts are made in the database (see README).
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/layouts/auth-layout/AuthLayout";
import { SignUpForm } from "@/components/patterns/auth-forms/SignUpForm";
import { getSession, homeFor } from "@/lib/session";

export const metadata = { title: "Create your account · FlowOui" };

export default async function SignUpPage({ searchParams }) {
    const { email } = await searchParams;
    const { profile } = await getSession();
    if (profile) redirect(homeFor(profile.role));

    return (
        <AuthLayout
            heroTitle="Start your application with confidence"
            heroBody="One place for your intake, documents and every update from your case team"
            title="Create your account"
            intro="It takes a minute. You can save your intake and come back any time."
        >
            <SignUpForm defaultEmail={typeof email === "string" ? email : ""} />
        </AuthLayout>
    );
}
