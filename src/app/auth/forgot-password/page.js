import { AuthLayout } from "@/components/layouts/auth-layout/AuthLayout";
import { ForgotPasswordForm } from "@/components/patterns/auth-forms/ForgotPasswordForm";

export const metadata = { title: "Reset your password · FlowOui" };

export default function ForgotPasswordPage() {
    return (
        <AuthLayout
            heroTitle="Your next step is clear"
            heroBody="See where your application stands and what needs your attention"
            title="Forgot your password?"
            intro="Enter your email and we'll send you a link to choose a new one."
        >
            <ForgotPasswordForm />
        </AuthLayout>
    );
}
