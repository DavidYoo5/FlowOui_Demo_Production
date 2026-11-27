"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { PasswordFields } from "@/components/patterns/auth-forms/PasswordFields";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { changePassword, passwordProblem } from "@/lib/auth";

// New password, after the reset email's link signed the user in (app/auth/confirm).
// `home` is where the user's role lands (client or staff overview).
export function ResetPasswordForm({ home }) {
    const router = useRouter();
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");

    async function handleReset(formData) {
        const password = String(formData.get("password") ?? "");
        const problem = passwordProblem(
            password,
            String(formData.get("confirmPassword") ?? ""),
        );
        setError(problem);
        setFormError("");
        if (problem) return;
        const result = await changePassword(password);
        if (result.error) {
            setFormError(result.error);
            return;
        }
        router.replace(home);
        router.refresh();
    }

    return (
        <CustomForm action={handleReset}>
            <FormMessage variant="error">{formError}</FormMessage>
            <PasswordFields label="New password" error={error} />
            <SubmitButton fullWidth pendingLabel="Saving…">
                Save new password
            </SubmitButton>
        </CustomForm>
    );
}
