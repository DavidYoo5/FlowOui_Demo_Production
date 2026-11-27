"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { Input } from "@/components/ui/Input";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { signIn } from "@/lib/auth";
import { ROUTES } from "@/lib/routes";
import { TextLink } from "@/components/ui/TextLink";

// Email + password sign-in. Staff go to /staff, clients to /client (or back to `next`, the page
// they were sent here from, if it's on their side). `notice` is { variant, text } from the page.
export function SignInForm({ next, notice }) {
    const router = useRouter();
    const [error, setError] = useState("");
    const [email, setEmail] = useState("");

    async function handleLogin(formData) {
        const enteredEmail = String(formData.get("email") ?? "");
        setEmail(enteredEmail);
        setError("");
        const { role, error: signInError } = await signIn(
            enteredEmail,
            formData.get("password"),
        );
        if (signInError) {
            setError(signInError);
            return;
        }
        const home =
            role === "staff" ? ROUTES.staff.overview : ROUTES.client.overview;
        router.replace(next?.startsWith(home) ? next : home);
        router.refresh();
    }

    return (
        <CustomForm action={handleLogin}>
            <FormMessage variant={notice?.variant}>{notice?.text}</FormMessage>
            <FormField id="email" label="Email">
                <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    defaultValue={email}
                    placeholder="name@example.com"
                    required
                    aria-invalid={!!error}
                />
            </FormField>
            <FormField id="password" label="Password" error={error}>
                <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    aria-invalid={!!error}
                    aria-describedby={error ? "password-error" : undefined}
                />
            </FormField>
            <div className="auth-layout__row">
                <TextLink href={ROUTES.forgotPassword} size="sm">
                    Forgot password?
                </TextLink>
            </div>
            <SubmitButton fullWidth pendingLabel="Signing in…">
                Login
            </SubmitButton>
            <p className="auth-layout__footer">
                New to FlowOui?{" "}
                <TextLink href={ROUTES.signUp} size="sm">
                    Create an account
                </TextLink>
            </p>
        </CustomForm>
    );
}
