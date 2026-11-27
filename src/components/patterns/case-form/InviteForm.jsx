"use client";

import { useActionState, useRef } from "react";
import { sendInvitation } from "@/app/staff/actions";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { VisaTypeOptions } from "@/components/patterns/case-form/VisaTypeOptions";
import { DateInput, findDateProblems } from "@/components/ui/DateInput";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/ui/SubmitButton";
import "./CaseForm.css";

// Invite a client by email (BEM block: .case-form). Supabase emails them a link to
// /auth/accept-invite, where they choose a password. The visa type and due date are given to
// their account when it's made, so they see them from their first sign-in.
// A half-typed due date would be sent as "" (no due date), so it's caught here first.
export function InviteForm() {
    const formRef = useRef(null);
    const [result, formAction] = useActionState(async (previous, formData) => {
        const [problem] = findDateProblems(formRef.current);
        if (problem) return { ok: false, dateError: problem[1] };
        return sendInvitation(previous, formData);
    }, null);
    return (
        // A new key after each successful send empties the fields for the next invite.
        <CustomForm
            ref={formRef}
            key={result?.ok ? result.message : "invite"}
            action={formAction}
            className="case-form"
        >
            <div className="case-form__grid">
                <FormField id="inviteEmail" label="Client email">
                    <Input
                        id="inviteEmail"
                        name="email"
                        type="email"
                        placeholder="client@example.com"
                        required
                    />
                </FormField>
                <FormField id="inviteName" label="Client name">
                    <Input
                        id="inviteName"
                        name="fullName"
                        placeholder="Maya Lee"
                    />
                </FormField>
                <FormField id="inviteVisa" label="Visa type">
                    <Select id="inviteVisa" name="visaType" defaultValue="">
                        <VisaTypeOptions />
                    </Select>
                </FormField>
                <FormField
                    id="inviteDue"
                    label="Due date"
                    error={result?.dateError}
                >
                    <DateInput
                        id="inviteDue"
                        name="dueDate"
                        aria-invalid={Boolean(result?.dateError) || undefined}
                        aria-describedby={
                            result?.dateError ? "inviteDue-error" : undefined
                        }
                    />
                </FormField>
            </div>
            <FormMessage variant={result?.ok ? "success" : "error"}>
                {result?.message}
            </FormMessage>
            <div className="case-form__actions">
                <SubmitButton wide pendingLabel="Sending…">
                    Send invitation
                </SubmitButton>
            </div>
        </CustomForm>
    );
}
