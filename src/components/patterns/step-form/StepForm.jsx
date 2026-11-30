"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Info, Plus, Trash2 } from "lucide-react";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { Button } from "@/components/ui/Button";
import { DateInput, findDateProblems } from "@/components/ui/DateInput";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
    getStepAnswer,
    getStepRequests,
    saveStepAnswer,
} from "@/data/intake-data";
import { ReviewRequestNote } from "@/components/patterns/review-request/ReviewRequestNote";
import {
    entryName,
    getMissingFields,
    hasEntries,
    isFieldDisabled,
    parseStepForm,
} from "@/lib/intake";
import { useClientData } from "@/data/client-data";
import { today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import "./StepForm.css";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";

const REQUIRED_MESSAGE = "This answer is required.";
const AUTOSAVE_DELAY = 1500; // ms after the last change
const YES_NO = [
    ["yes", "Yes"],
    ["no", "No"],
];

// Picks the control for a field's type: select / yesNo → Select, textarea → Textarea, the rest → Input.
// name is the input name (and id); it differs from field.name inside numbered entries.
function FieldControl({
    field,
    name = field.name,
    value,
    invalid,
    disabled,
    onChange,
}) {
    const common = {
        id: name,
        name,
        defaultValue: value ?? "",
        disabled,
        onChange,
        "aria-invalid": invalid || undefined,
        "aria-describedby": invalid ? `${name}-error` : undefined,
    };

    if (field.type === "select" || field.type === "yesNo") {
        const options =
            field.type === "yesNo"
                ? YES_NO
                : (field.options ?? []).map((option) => [option, option]);
        return (
            <Select {...common}>
                <option value="">
                    {field.type === "yesNo"
                        ? "Yes / No"
                        : (field.placeholder ?? "Select")}
                </option>
                {options.map(([optionValue, label]) => (
                    <option key={optionValue} value={optionValue}>
                        {label}
                    </option>
                ))}
            </Select>
        );
    }
    if (field.type === "textarea") {
        return <Textarea {...common} placeholder={field.placeholder} />;
    }
    // Dates and months: Year / Month / Day boxes. Dates of birth can't be in the future.
    if (field.type === "date" || field.type === "month") {
        return (
            <DateInput
                {...common}
                type={field.type}
                max={/dateOfBirth$/i.test(field.name) ? today() : undefined}
            />
        );
    }
    // text, email and tel are all <input> with a different type.
    return (
        <Input {...common} type={field.type} placeholder={field.placeholder} />
    );
}

// One labelled field: FormField around the right control, with its error.
// A field that doesn't apply (its dependsOn answer isn't chosen) is hidden and disabled: out of sight,
// left out of the save and never required, but what was typed in it comes back if it opens again.
function StepField({
    field,
    name = field.name,
    value,
    errors,
    disabled,
    hideWhenDisabled = false,
    onChange,
    notes = [],
    className,
}) {
    const invalid = errors.has(name) && !disabled;
    return (
        <FormField
            id={name}
            label={field.required ? `${field.label} *` : field.label}
            error={invalid ? errors.get(name) : undefined}
            hidden={hideWhenDisabled && disabled}
            className={className}
        >
            <FieldControl
                field={field}
                name={name}
                value={value}
                invalid={invalid}
                disabled={disabled}
                onChange={onChange}
            />
            {notes.map((request) => (
                <ReviewRequestNote key={request.id} request={request} />
            ))}
        </FormField>
    );
}

// One intake step as a card (BEM block: .step-form): fields, "Why we ask", then
// Save & exit / Previous / Save & continue. Answers load from and save to data/intake-data.js;
// the page moves on only once the save worked.
// prevHref is omitted on the first step; nextHref and exitHref are where the buttons go after saving.
export function StepForm(props) {
    // Render nothing until the saved answers have loaded, then the form.
    const data = useClientData();
    if (!data) return null;
    // key: moving to another step starts a fresh form (its own answers, gate and errors)
    return (
        <StepFormContent
            key={props.step.id}
            {...props}
            answer={getStepAnswer(data, props.step.id)}
            requests={getStepRequests(data, props.step)}
        />
    );
}

function StepFormContent({
    step,
    answer,
    requests,
    prevHref,
    nextHref,
    exitHref,
    className,
}) {
    const router = useRouter();
    const [errors, setErrors] = useState(new Map()); // input name → message
    const [gate, setGate] = useState(
        step.gate ? (answer[step.gate.name] ?? "") : "",
    );
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const continueRef = useRef(null);
    const formRef = useRef(null);

    // ---- Autosave ----------------------------------------------------------
    // Every change is saved as a draft AUTOSAVE_DELAY ms after the last keystroke (no required-field
    // check, like Save & exit). Leaving the step another way (sidebar, back link) saves at once;
    // closing or reloading the tab with a save pending asks first. Saves run one after another,
    // so an older draft can never land after a newer one.
    const [autosave, setAutosave] = useState({ status: "idle" }); // idle | pending | saving | saved | error
    const draft = useRef(null); // the newest unsaved answer, or null when everything is saved
    const timer = useRef(null);
    const queue = useRef(Promise.resolve());
    const running = useRef(0); // saves in flight, for the leave warning
    const flushRef = useRef(() => {});

    // Reads what's in the form now (disabled fields are left out) as the answer to save.
    function captureDraft() {
        if (formRef.current)
            draft.current = parseStepForm(step, new FormData(formRef.current));
    }

    // Saves the newest draft, after any save already running. Returns when it's done.
    function flushDraft() {
        clearTimeout(timer.current);
        timer.current = null;
        const values = draft.current;
        if (!values) return queue.current;
        draft.current = null;
        running.current += 1;
        setAutosave({ status: "saving" });
        const run = queue.current.then(() => saveStepAnswer(step.id, values));
        queue.current = run.then(
            () => {
                running.current -= 1;
                // A newer change may have arrived while this one was saving.
                if (!draft.current) setAutosave({ status: "saved" });
            },
            (error) => {
                running.current -= 1;
                draft.current ??= values; // keep it, so the next change or Save tries again
                setAutosave({ status: "error", message: error.message });
            },
        );
        return queue.current;
    }

    function scheduleDraft() {
        captureDraft();
        setAutosave({ status: "pending" });
        clearTimeout(timer.current);
        timer.current = setTimeout(flushDraft, AUTOSAVE_DELAY);
    }

    // Keep the latest flushDraft for the effects below, which are set up once.
    useEffect(() => {
        flushRef.current = flushDraft;
    });

    useEffect(() => {
        // Closing or reloading the tab with an unsaved draft: try to save, and ask the browser
        // to confirm leaving, in case the save doesn't finish in time.
        function warnBeforeUnload(event) {
            if (!draft.current && running.current === 0) return;
            flushRef.current();
            event.preventDefault();
            event.returnValue = "";
        }
        window.addEventListener("beforeunload", warnBeforeUnload);
        return () => {
            window.removeEventListener("beforeunload", warnBeforeUnload);
            // Leaving the step through a link: save what's left. The save carries on after the
            // page changes (data/client-data.js keeps the result).
            flushRef.current();
        };
    }, []);

    async function handleSubmit(event) {
        event.preventDefault();
        if (saving) return;
        const intent = event.nativeEvent.submitter?.value; // "continue" | "previous" | "exit"
        const formData = new FormData(event.currentTarget); // disabled fields are left out

        if (intent === "continue") {
            // A date with a box left empty or that isn't real reads as empty, so name its problem
            // first: "required" would be confusing when the client can see what they typed.
            const dates = new Map(findDateProblems(event.currentTarget));
            const missing = getMissingFields(step, formData).filter(
                (name) => !dates.has(name),
            );
            const found = new Map([
                ...dates,
                ...missing.map((name) => [name, REQUIRED_MESSAGE]),
            ]);
            setErrors(found);
            if (found.size > 0) {
                document.getElementById([...found.keys()][0])?.focus();
                return;
            }
        }

        setSaving(true);
        setSaveError("");
        // This save replaces any pending draft; wait for one that's already running.
        clearTimeout(timer.current);
        draft.current = null;
        try {
            await queue.current;
            await saveStepAnswer(step.id, parseStepForm(step, formData));
            router.push(
                intent === "previous"
                    ? prevHref
                    : intent === "exit"
                      ? exitHref
                      : nextHref,
            );
        } catch (error) {
            setSaveError(error.message); // stay on the step, with everything still typed in
            setSaving(false);
        }
    }

    // Enter in a text field would press the first submit button in the form (Save & exit, which skips
    // the required check). Send it to Save & continue instead.
    function handleKeyDown(event) {
        if (event.key !== "Enter" || event.target.tagName !== "INPUT") return;
        event.preventDefault();
        if (saving) return;
        event.currentTarget.requestSubmit(continueRef.current);
    }

    // Typing in a field clears its error and schedules a draft save.
    // (A date's Year / Month / Day boxes carry the field's name in data-field.)
    function handleChange(event) {
        const name = event.target.dataset.field || event.target.name;
        if (errors.has(name))
            setErrors(
                (current) =>
                    new Map([...current].filter(([item]) => item !== name)),
            );
        scheduleDraft();
    }

    // Removing an entry changes the answer without a change event; save once the form has updated.
    function handleEntriesChange() {
        setTimeout(scheduleDraft, 0);
    }

    // A gate answered No swaps in its own "Why we ask" text.
    const saidNo = Boolean(step.gate) && gate === "no";
    const whyWeAsk = saidNo ? step.gate.whyIfNo : step.whyWeAsk;
    const beCareful = saidNo ? step.gate.carefulIfNo : step.beCareful;

    return (
        <form
            ref={formRef}
            onSubmit={handleSubmit}
            onKeyDown={handleKeyDown}
            onChange={handleChange}
            noValidate
            className={cn("step-form", className)}
        >
            <section className="step-form__card">
                <div className="step-form__intro">
                    <h2 className="step-form__title">{step.title}</h2>
                    <p className="step-form__hint">
                        {step.gate
                            ? "Answer the questions below."
                            : "Complete this step."}{" "}
                        Fields marked * are required when applicable.
                    </p>
                </div>

                {/* Requests about the whole step or section; answer-level ones sit beside the answer */}
                {requests
                    .filter((request) => !request.fieldName)
                    .map((request) => (
                        <ReviewRequestNote
                            key={request.id}
                            request={request}
                            showLabel
                        />
                    ))}

                {hasEntries(step) ? (
                    <EntryFields
                        step={step}
                        answer={answer}
                        errors={errors}
                        gate={gate}
                        onGateChange={setGate}
                        onEntriesChange={handleEntriesChange}
                    />
                ) : (
                    <PlainFields
                        step={step}
                        answer={answer}
                        errors={errors}
                        requests={requests}
                    />
                )}

                <aside className="step-form__why">
                    <Info className="step-form__why-icon" aria-hidden />
                    <div className="step-form__why-text">
                        <h3 className="step-form__why-title">Why we ask</h3>
                        <p>{whyWeAsk}</p>
                        {beCareful && <p>Be careful: {beCareful}</p>}
                    </div>
                </aside>
            </section>

            {saveError && (
                <FormMessage variant="error">
                    <strong>Your answers weren&apos;t saved</strong>
                    <span>{saveError}</span>
                </FormMessage>
            )}

            <div className="step-form__actions">
                <Button
                    type="submit"
                    name="intent"
                    value="exit"
                    variant="secondary"
                    disabled={saving}
                >
                    Save &amp; exit
                </Button>
                <AutosaveStatus state={autosave} />
                <div className="step-form__actions-group">
                    {prevHref && (
                        <Button
                            type="submit"
                            name="intent"
                            value="previous"
                            variant="secondary"
                            disabled={saving}
                        >
                            Previous step
                        </Button>
                    )}
                    <Button
                        ref={continueRef}
                        type="submit"
                        name="intent"
                        value="continue"
                        wide
                        disabled={saving}
                    >
                        {saving ? "Saving…" : "Save & continue"}
                    </Button>
                </div>
            </div>
        </form>
    );
}

// "Saving…" / "Draft saved" / "Couldn't save" next to the buttons. role=status so screen readers
// hear it change without moving focus.
function AutosaveStatus({ state }) {
    const text = {
        idle: "",
        pending: "Unsaved changes",
        saving: "Saving draft…",
        saved: "Draft saved",
        error: "Couldn't save your draft. We'll try again when you make a change.",
    }[state.status];
    return (
        <p
            role="status"
            className={cn(
                "step-form__autosave",
                state.status === "error" && "step-form__autosave--error",
            )}
        >
            {text}
        </p>
    );
}

// A plain step: one set of fields. dependsOn fields appear and disappear as their controlling
// answer changes. First field full width, the rest two per row (every field paired when pairAll).
function PlainFields({ step, answer, errors, requests }) {
    const [values, setValues] = useState(answer); // live answers for dependsOn
    return (
        <div className="step-form__grid">
            {step.fields.map((field, index) => (
                <StepField
                    key={field.name}
                    field={field}
                    value={answer[field.name]}
                    errors={errors}
                    disabled={isFieldDisabled(field, values)}
                    hideWhenDisabled
                    notes={requests.filter((r) => r.fieldName === field.name)}
                    onChange={(event) =>
                        setValues((current) => ({
                            ...current,
                            [field.name]: event.target.value,
                        }))
                    }
                    className={cn(
                        index === 0 &&
                            !step.pairAll &&
                            "step-form__field--full",
                    )}
                />
            ))}
        </div>
    );
}

// A gate or repeatable step: optional Yes/No first, then numbered entries ("entry-0-lastName", ...)
// with Add another entry / remove. Entries are hidden (and disabled, so they are not saved) until the gate is Yes;
// what was typed in them stays, so it comes back if the answer goes back to Yes.
function EntryFields({
    step,
    answer,
    errors,
    gate,
    onGateChange,
    onEntriesChange,
}) {
    // Each entry keeps a stable key, so removing one keeps what was typed in the others
    // (inputs are uncontrolled); input names are renumbered by position.
    const [entries, setEntries] = useState(() =>
        (answer.entries?.length ? answer.entries : [{}]).map((saved, key) => ({
            key,
            saved,
        })),
    );
    const [nextKey, setNextKey] = useState(entries.length);
    const open = step.repeatable || gate === "yes";

    function addEntry() {
        setEntries((current) => [...current, { key: nextKey, saved: {} }]);
        setNextKey((key) => key + 1);
    }

    return (
        <>
            {step.gate && (
                <StepField
                    field={{
                        name: step.gate.name,
                        label: step.gate.question,
                        type: "yesNo",
                        required: true,
                    }}
                    value={gate}
                    errors={errors}
                    onChange={(event) => onGateChange(event.target.value)}
                />
            )}

            {entries.map(({ key, saved }, index) => (
                <fieldset
                    key={key}
                    hidden={!open}
                    disabled={!open}
                    aria-label={
                        entries.length > 1 ? `Entry ${index + 1}` : undefined
                    }
                    className={cn(
                        "step-form__grid",
                        index > 0 && "step-form__grid--divided",
                    )}
                >
                    {entries.length > 1 && (
                        <div className="step-form__entry-header">
                            <span className="step-form__entry-label">
                                Entry {index + 1}
                            </span>
                            <button
                                type="button"
                                aria-label={`Remove entry ${index + 1}`}
                                onClick={() => {
                                    setEntries((current) =>
                                        current.filter(
                                            (entry) => entry.key !== key,
                                        ),
                                    );
                                    onEntriesChange();
                                }}
                                className="step-form__remove"
                            >
                                <Trash2 aria-hidden />
                            </button>
                        </div>
                    )}
                    {step.fields.map((field) => (
                        <StepField
                            key={field.name}
                            field={field}
                            name={entryName(index, field.name)}
                            value={saved[field.name]}
                            errors={errors}
                            disabled={!open}
                        />
                    ))}
                </fieldset>
            ))}

            {open && (
                <button
                    type="button"
                    onClick={addEntry}
                    className="step-form__add"
                >
                    <Plus aria-hidden />
                    Add another entry
                </button>
            )}
        </>
    );
}
