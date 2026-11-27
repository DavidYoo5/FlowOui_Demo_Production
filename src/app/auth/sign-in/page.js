// Sign-in for clients and staff. Staff land on /staff, clients on /client.
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/layouts/auth-layout/AuthLayout";
import { SignInForm } from "@/components/patterns/auth-forms/SignInForm";
import { getSession, homeFor } from "@/lib/session";
import { safeNext } from "@/lib/safe-next";

export const metadata = { title: "Sign in · FlowOui" };

// ?notice=... from other pages, shown above the form.
const NOTICES = {
    "link-expired": {
        variant: "error",
        text: "That email link has expired or was already used. Sign in, or ask for a new link.",
    },
    "signed-out": { variant: "info", text: "You've been signed out." },
};

export default async function SignInPage({ searchParams }) {
    const { next, notice } = await searchParams;
    const { profile } = await getSession();
    if (profile) redirect(homeFor(profile.role)); // already signed in

    return (
        <AuthLayout
            heroTitle="Your next step is clear"
            heroBody="See where your application stands and what needs your attention"
            title="Welcome back!"
        >
            <SignInForm next={safeNext(next, "")} notice={NOTICES[notice]} />
        </AuthLayout>
    );
}
