"use client";

import { useRef, useState } from "react";
import { combineDate, formatTypedDate, splitDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import "./Input.css";

const UNFINISHED_MESSAGE = "Finish the date (YYYY-MM-DD).";
const UNFINISHED_MONTH_MESSAGE = "Finish the date (YYYY-MM).";

// Every DateInput in `form` that's half typed or not a real date, as [name, message] pairs.
// Those send "" with the form, so check before saving and show the message instead
// (StepForm, AssignCaseForm, InviteForm). Fields that are switched off are skipped.
export function findDateProblems(form) {
    if (!form) return [];
    return [...form.querySelectorAll("input[data-date-state]")]
        .filter(
            (input) =>
                !input.disabled &&
                ["incomplete", "invalid"].includes(input.dataset.dateState),
        )
        .map((input) => [
            input.name,
            input.dataset.dateState === "invalid"
                ? input.dataset.dateMessage
                : input.dataset.dateKind === "month"
                  ? UNFINISHED_MONTH_MESSAGE
                  : UNFINISHED_MESSAGE,
        ]);
}

// A date typed into one box as YYYY-MM-DD (type="month": YYYY-MM). Digits only; the dashes appear
// by themselves ("20300515" → "2030-05-15"), and typing - / . or a space ends a part early
// ("2030-5-15" works). Same in every browser, the year stops at four digits, and there are no
// separate parts for Tab or → to skip. Styled like Input.
//
// The form gets one value under `name`: "YYYY-MM-DD" ("YYYY-MM" for months), or "" while it's
// empty, unfinished or not a real date. That hidden input also carries data-date-state
// ("empty" | "incomplete" | "invalid" | "ok") and data-date-message, so a form can explain
// what's wrong (findDateProblems above).
// `max` is the latest allowed date ("YYYY-MM-DD"), e.g. today for a date of birth.
export function DateInput({
    id,
    name,
    type = "date",
    defaultValue,
    disabled,
    max,
    className,
    "aria-invalid": invalid,
    "aria-describedby": describedBy,
}) {
    const withDay = type !== "month";
    const hiddenRef = useRef(null);
    // Read once: after this the box is the source of truth (it's uncontrolled).
    const [initial] = useState(() => {
        const result = combineDate(splitDate(defaultValue), { withDay, max });
        return { text: defaultValue ?? "", result };
    });

    // Tidies what was typed and puts the date into the hidden input the form reads.
    function handleChange(event) {
        const box = event.currentTarget;
        const text = formatTypedDate(box.value, { withDay });
        if (text !== box.value) box.value = text;
        const result = combineDate(splitDate(text), { withDay, max });
        const hidden = hiddenRef.current;
        hidden.value = result.value;
        hidden.dataset.dateState = result.state;
        hidden.dataset.dateMessage = result.message ?? "";
    }

    return (
        <>
            <input
                id={id}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={withDay ? "YYYY-MM-DD" : "YYYY-MM"}
                defaultValue={initial.text}
                disabled={disabled}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                // The form's own change handler (autosave, clearing errors) knows the field by this.
                data-field={name}
                onChange={handleChange}
                className={cn("input", className)}
            />
            <input
                ref={hiddenRef}
                type="hidden"
                name={name}
                defaultValue={initial.result.value}
                disabled={disabled}
                data-date-state={initial.result.state}
                data-date-kind={type}
                data-date-message={initial.result.message ?? ""}
            />
        </>
    );
}
