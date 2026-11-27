// Reached from the password reset email (through app/auth/confirm, which signs the user in).
import { AuthLayout } from "@/components/layouts/auth-layout/AuthLayout";
import { ResetPasswordForm } from "@/components/patterns/auth-forms/ResetPasswordForm";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { getSession, homeFor } from "@/lib/session";
import { ROUTES } from "@/lib/routes";
import { TextLink } from "@/components/ui/TextLink";

export const metadata = { title: "Choose a new password · FlowOui" };

export default async function ResetPasswordPage() {
    const { profile } = await getSession();
    return (
        <AuthLayout
            heroTitle="Your next step is clear"
            heroBody="See where your application stands and what needs your attention"
            title="Choose a new password"
        >
            {profile ? (
                <ResetPasswordForm home={homeFor(profile.role)} />
            ) : (
                <>
                    <FormMessage variant="error">
                        <strong>This reset link has expired</strong>
                        <span>
                            Ask for a new one and use it within an hour.
                        </span>
                    </FormMessage>
                    <p className="auth-layout__footer">
                        <TextLink href={ROUTES.forgotPassword} size="sm">
                            Send a new reset link
                        </TextLink>
                    </p>
                </>
            )}
        </AuthLayout>
    );
}
