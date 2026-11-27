"use client";

import { useState } from "react";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { Input } from "@/components/ui/Input";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { sendPasswordReset } from "@/lib/auth";
import { ROUTES } from "@/lib/routes";
import { TextLink } from "@/components/ui/TextLink";

// Emails a link to /auth/reset-password. Says the same thing whether or not the email has an
// account, so the form can't be used to find out who's a client.
export function ForgotPasswordForm() {
    const [error, setError] = useState("");
    const [sentTo, setSentTo] = useState("");

    async function handleSend(formData) {
        const email = String(formData.get("email") ?? "").trim();
        setError("");
        const result = await sendPasswordReset(email);
        if (result.error) setError(result.error);
        else setSentTo(email);
    }

    if (sentTo) {
        return (
            <>
                <FormMessage variant="success">
                    <strong>Check your email</strong>
                    <span>
                        If {sentTo} has a FlowOui account, we sent it a link to
                        choose a new password.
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
        <CustomForm action={handleSend}>
            <FormField id="email" label="Email" error={error}>
                <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    required
                    aria-invalid={!!error}
                />
            </FormField>
            <SubmitButton fullWidth pendingLabel="Sending…">
                Email me a reset link
            </SubmitButton>
            <p className="auth-layout__footer">
                Remembered it?{" "}
                <TextLink href={ROUTES.signIn} size="sm">
                    Sign in
                </TextLink>
            </p>
        </CustomForm>
    );
}
