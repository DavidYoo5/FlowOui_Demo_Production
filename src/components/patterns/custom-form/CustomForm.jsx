"use client";

import { useTransition } from "react";
import { FormPendingContext } from "@/components/ui/form-pending";
import { cn } from "@/lib/utils";
import "./CustomForm.css";

// Form wrapper (BEM block: .form): fields stack with 24px gaps.
// Pass a server action or handler via `action`; it gets the form's FormData. Fields go in children.
// `ref` reaches the <form> itself (e.g. to check its DateInputs before sending).
//
// The action runs from onSubmit instead of <form action>, because with <form action> React empties
// every field once the action finishes. Drop-downs and dates would then jump back to the values the
// page first loaded with (after a successful save), or lose what was typed (after an error).
// To clear a form on purpose, change its key (see InviteForm, the profile's password card).
// SubmitButton still shows "Saving…" while it runs (FormPendingContext).
export function CustomForm({ action, children, className, ref }) {
    const [pending, startTransition] = useTransition();

    function handleSubmit(event) {
        event.preventDefault();
        if (pending || !action) return;
        // The button that was pressed comes along too (e.g. name="decision" value="approve").
        const formData = new FormData(
            event.currentTarget,
            event.nativeEvent.submitter,
        );
        startTransition(async () => {
            await action(formData);
        });
    }

    return (
        <FormPendingContext value={pending}>
            <form
                ref={ref}
                onSubmit={handleSubmit}
                aria-busy={pending || undefined}
                className={cn("form", className)}
            >
                {children}
            </form>
        </FormPendingContext>
    );
}
