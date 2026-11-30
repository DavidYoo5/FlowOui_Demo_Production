"use client";

import { useFormStatus } from "react-dom";
import { Button } from "./Button";
import { useFormPending } from "./form-pending";

// Submit button: greys out and shows `pendingLabel` while the form's action runs, so a slow network
// can't send the form twice. Works in a CustomForm and in a plain <form action={...}>.
// Takes the same props as Button.
export function SubmitButton({ children, pendingLabel, disabled, ...props }) {
    const { pending: formActionPending } = useFormStatus(); // plain <form action>
    const customFormPending = useFormPending(); // CustomForm
    const pending = formActionPending || customFormPending;
    return (
        <Button
            type="submit"
            disabled={pending || disabled}
            aria-busy={pending || undefined}
            {...props}
        >
            {pending ? (pendingLabel ?? children) : children}
        </Button>
    );
}
