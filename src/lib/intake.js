// Intake logic with no UI: which fields are open, what a submitted step form means,
// which required answers are missing, and how far along the intake is.
// Shared by StepForm, the intake dashboard and the step page.
//
// Saved answer shapes (stored as-is in application_answers, see data/intake-data.js):
//   plain step  { lastName: "Kim", citizenship: "Canada", ... }
//   entry step  { hasChildren: "yes", entries: [{ lastName: "Kim", ... }, ...] }
//               (gate steps and repeatable steps; the gate's own Yes/No sits next to entries)

// Relative import with .js so `node --test` can load it too (Next resolves it the same way).
import { INTAKE_CATEGORIES, INTAKE_STEPS } from "../data/intake-steps.js";

// Inputs inside repeated entries are named "entry-<index>-<field>", e.g. "entry-0-lastName".
export const entryName = (index, fieldName) => `entry-${index}-${fieldName}`;

// Gate steps ("Do you have children?") and repeatable steps ("every school") hold a list of entries.
export const hasEntries = (step) => Boolean(step.gate || step.repeatable);

// dependsOn: the field stays closed until one of the controlling fields has one of the listed values,
// e.g. spouse details open on "Married", an explanation opens on "yes".
export function isFieldDisabled(field, values) {
    if (!field.dependsOn) return false;
    const controls = [].concat(field.dependsOn.field);
    return !controls.some((name) =>
        field.dependsOn.values.includes(values[name]),
    );
}

const reader = (formData) => (name) => String(formData.get(name) ?? "").trim();
const filled = (value) => value !== undefined && value !== "";

// Entry indexes present in the form, in order (gaps are fine after removing an entry).
function entryIndexes(formData) {
    const indexes = new Set();
    for (const key of formData.keys()) {
        const match = /^entry-(\d+)-/.exec(key);
        if (match) indexes.add(Number(match[1]));
    }
    return [...indexes].sort((a, b) => a - b);
}

// One entry's values, read from its numbered inputs.
function readEntry(step, read, index) {
    return Object.fromEntries(
        step.fields.map((field) => [
            field.name,
            read(entryName(index, field.name)),
        ]),
    );
}

// Submitted step form → the answer to save.
// Entries left completely blank are dropped; a gate answered anything but Yes keeps none.
export function parseStepForm(step, formData) {
    const read = reader(formData);

    if (!hasEntries(step)) {
        return Object.fromEntries(
            step.fields.map((field) => [field.name, read(field.name)]),
        );
    }

    const answer = {};
    if (step.gate) answer[step.gate.name] = read(step.gate.name);
    const open = step.repeatable || answer[step.gate.name] === "yes";
    answer.entries = open
        ? entryIndexes(formData)
              .map((index) => readEntry(step, read, index))
              .filter((entry) => Object.values(entry).some(filled))
        : [];
    return answer;
}

// Required answers missing from a submitted step form, as input names (so errors and focus can find them).
// Closed dependsOn fields are never required. An open entry step needs at least one entry,
// and every entry that has anything in it must be complete.
export function getMissingFields(step, formData) {
    const read = reader(formData);
    const required = step.fields.filter((field) => field.required);

    if (!hasEntries(step)) {
        const values = Object.fromEntries(
            step.fields.map((field) => [field.name, read(field.name)]),
        );
        return required
            .filter(
                (f) => !isFieldDisabled(f, values) && !filled(values[f.name]),
            )
            .map((f) => f.name);
    }

    if (step.gate) {
        const gate = read(step.gate.name);
        if (!gate) return [step.gate.name];
        if (gate !== "yes") return [];
    }

    const indexes = entryIndexes(formData);
    const started = indexes.filter((index) =>
        Object.values(readEntry(step, read, index)).some(filled),
    );
    // Nothing typed anywhere: point at the first entry's required fields.
    const toCheck = started.length > 0 ? started : indexes.slice(0, 1);
    return toCheck.flatMap((index) => {
        const entry = readEntry(step, read, index);
        return required
            .filter((f) => !isFieldDisabled(f, entry) && !filled(entry[f.name]))
            .map((f) => entryName(index, f.name));
    });
}

// ---- Progress -------------------------------------------------------------

export const STATUS_LABEL = {
    not_started: "Not started",
    in_progress: "In progress",
    complete: "Complete",
};

// Every required field filled, ignoring closed dependsOn fields.
const isComplete = (requiredFields, values) =>
    requiredFields.every(
        (field) => isFieldDisabled(field, values) || filled(values[field.name]),
    );

// One step's status from its saved answer (see shapes at the top of this file).
// Gate answered No = complete. Gate Yes / repeatable = at least one entry, every entry complete.
export function getStepStatus(step, answer) {
    if (!answer) return "not_started";
    const required = step.fields.filter((field) => field.required);

    if (hasEntries(step)) {
        const entries = answer.entries ?? [];
        if (step.gate) {
            const gate = answer[step.gate.name];
            if (gate === "no") return "complete";
            if (gate !== "yes") return "not_started";
            if (entries.length === 0) return "in_progress"; // said Yes, nothing entered yet
        } else if (entries.length === 0) {
            return "not_started";
        }
        return entries.every((entry) => isComplete(required, entry))
            ? "complete"
            : "in_progress";
    }

    if (!Object.values(answer).some(filled)) return "not_started";
    return isComplete(required, answer) ? "complete" : "in_progress";
}

export const getCategorySteps = (categoryId) =>
    INTAKE_STEPS.filter((step) => step.category === categoryId);

// "done / total" steps in one section, for the step page's section list.
export function getCategoryProgress(categoryId, answers) {
    const steps = getCategorySteps(categoryId);
    return {
        done: steps.filter(
            (step) => getStepStatus(step, answers[step.id]) === "complete",
        ).length,
        total: steps.length,
    };
}

// A section is complete when all its steps are, not started when none are.
export function getCategoryStatus(categoryId, answers) {
    const statuses = getCategorySteps(categoryId).map((step) =>
        getStepStatus(step, answers[step.id]),
    );
    if (statuses.every((status) => status === "complete")) return "complete";
    if (statuses.every((status) => status === "not_started"))
        return "not_started";
    return "in_progress";
}

// Whole-intake numbers for the dashboard and the step page's progress bar.
export function getIntakeProgress(answers) {
    const doneSteps = INTAKE_STEPS.filter(
        (step) => getStepStatus(step, answers[step.id]) === "complete",
    ).length;
    const completeCategories = INTAKE_CATEGORIES.filter(
        (category) => getCategoryStatus(category.id, answers) === "complete",
    ).length;
    return {
        doneSteps,
        totalSteps: INTAKE_STEPS.length,
        percent: Math.round((doneSteps / INTAKE_STEPS.length) * 100),
        completeCategories,
        totalCategories: INTAKE_CATEGORIES.length,
    };
}

// First step that isn't complete yet ("Continue my intake"); undefined once everything is done.
export const getNextIncompleteStep = (answers) =>
    INTAKE_STEPS.find(
        (step) => getStepStatus(step, answers[step.id]) !== "complete",
    );
