"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { PasswordFields } from "@/components/patterns/auth-forms/PasswordFields";
import { Input } from "@/components/ui/Input";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { passwordProblem, signUp } from "@/lib/auth";
import { ROUTES } from "@/lib/routes";
import { TextLink } from "@/components/ui/TextLink";

// Create a client account: name, email, password. If the project asks people to confirm their
// email (Supabase's default), we show "check your email" instead of signing straight in.
export function SignUpForm({ defaultEmail = "" }) {
    const router = useRouter();
    const [values, setValues] = useState({ fullName: "", email: defaultEmail });
    const [errors, setErrors] = useState({});
    const [sentTo, setSentTo] = useState("");

    async function handleSignUp(formData) {
        const fullName = String(formData.get("fullName") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        setValues({ fullName, email });

        const nextErrors = {
            fullName: fullName ? "" : "Enter your full name.",
            password: passwordProblem(
                password,
                String(formData.get("confirmPassword") ?? ""),
            ),
        };
        setErrors(nextErrors);
        if (nextErrors.fullName || nextErrors.password) return;

        const result = await signUp({ fullName, email, password });
        if (result.error) {
            setErrors({ form: result.error });
            return;
        }
        if (result.needsConfirmation) {
            setSentTo(email);
            return;
        }
        router.replace(ROUTES.client.overview);
        router.refresh();
    }

    if (sentTo) {
        return (
            <>
                <FormMessage variant="success">
                    <strong>Check your email</strong>
                    <span>
                        We sent a link to {sentTo}. Open it to finish creating
                        your account. It can take a minute to arrive, so check
                        your spam folder too.
                    </span>
                </FormMessage>
                <p className="auth-layout__footer">
                    <TextLink href={ROUTES.signIn} size="sm">
                        Back to sign in
                    </TextLink>
                </p>
            </>
        );
    }

    return (
        <CustomForm action={handleSignUp}>
            <FormMessage variant="error">{errors.form}</FormMessage>
            <FormField id="fullName" label="Full name" error={errors.fullName}>
                <Input
                    id="fullName"
                    name="fullName"
                    autoComplete="name"
                    defaultValue={values.fullName}
                    placeholder="Maya Lee"
                    required
                    aria-invalid={!!errors.fullName}
                />
            </FormField>
            <FormField id="email" label="Email">
                <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    defaultValue={values.email}
                    placeholder="name@example.com"
                    required
                />
            </FormField>
            <PasswordFields error={errors.password} />
            <SubmitButton fullWidth pendingLabel="Creating your account…">
                Create account
            </SubmitButton>
            <p className="auth-layout__footer">
                Already have an account?{" "}
                <TextLink href={ROUTES.signIn} size="sm">
                    Sign in
                </TextLink>
            </p>
        </CustomForm>
    );
}
