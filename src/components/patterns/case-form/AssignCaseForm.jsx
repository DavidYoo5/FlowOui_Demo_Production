"use client";

import { useActionState, useRef } from "react";
import { assignCase } from "@/app/staff/actions";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { VisaTypeOptions } from "@/components/patterns/case-form/VisaTypeOptions";
import { DateInput, findDateProblems } from "@/components/ui/DateInput";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/ui/SubmitButton";
import "./CaseForm.css";

// Staff set a client's visa type and due date (BEM block: .case-form). The client sees them on
// their overview, intake and profile straight after saving.
// A half-typed due date would be sent as "" and clear the saved one, so it's caught here first.
//   staff  [{ id, full_name, email }]: who the client can be assigned to (their review queue items)
export function AssignCaseForm({ client, staff = [] }) {
    const formRef = useRef(null);
    const [result, formAction] = useActionState(async (previous, formData) => {
        const [problem] = findDateProblems(formRef.current);
        if (problem) return { ok: false, dateError: problem[1] };
        return assignCase(previous, formData);
    }, null);
    return (
        <CustomForm ref={formRef} action={formAction} className="case-form">
            <input type="hidden" name="clientId" value={client.id} />
            <div className="case-form__grid">
                <FormField id="visaType" label="Visa type">
                    <Select
                        id="visaType"
                        name="visaType"
                        defaultValue={client.visa_type ?? ""}
                    >
                        <VisaTypeOptions emptyLabel="Not assigned yet" />
                    </Select>
                </FormField>
                <FormField id="assignedTo" label="Assigned to">
                    <Select
                        id="assignedTo"
                        name="assignedTo"
                        defaultValue={client.assigned_to ?? ""}
                    >
                        <option value="">Unassigned</option>
                        {staff.map((member) => (
                            <option key={member.id} value={member.id}>
                                {member.full_name || member.email}
                            </option>
                        ))}
                    </Select>
                </FormField>
                <FormField
                    id="dueDate"
                    label="Due date"
                    error={result?.dateError}
                >
                    <DateInput
                        id="dueDate"
                        name="dueDate"
                        defaultValue={client.due_date ?? ""}
                        aria-invalid={Boolean(result?.dateError) || undefined}
                        aria-describedby={
                            result?.dateError ? "dueDate-error" : undefined
                        }
                    />
                </FormField>
            </div>
            <FormMessage variant={result?.ok ? "success" : "error"}>
                {result?.message}
            </FormMessage>
            <div className="case-form__actions">
                <SubmitButton wide pendingLabel="Saving…">
                    Save case details
                </SubmitButton>
            </div>
        </CustomForm>
    );
}
