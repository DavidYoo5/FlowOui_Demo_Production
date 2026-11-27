import { hasEntries, isFieldDisabled } from "@/lib/intake";
import "./IntakeReview.css";

// Read-only intake answers, shared by the client's Review & submit page and the staff client page.
// StepAnswers shows one step's saved answer (lib/intake.js shapes).
const YES_NO_LABEL = { yes: "Yes", no: "No" };

// What to show for one saved value: Yes/No spelled out, a dash when empty.
const display = (field, value) =>
    (field.type === "yesNo" ? YES_NO_LABEL[value] : value) || "—";

// label / value rows for one set of answers, skipping dependsOn fields that are closed.
function AnswerRows({ fields, values }) {
    return (
        <dl className="intake-review__answers">
            {fields
                .filter((field) => !isFieldDisabled(field, values))
                .map((field) => (
                    <div key={field.name} className="intake-review__answer">
                        <dt className="intake-review__answer-label">
                            {field.label}
                        </dt>
                        <dd className="intake-review__answer-value">
                            {display(field, values[field.name])}
                        </dd>
                    </div>
                ))}
        </dl>
    );
}

// One step's saved answers: plain fields, or the gate answer then each entry.
export function StepAnswers({ step, answer = {} }) {
    if (!hasEntries(step))
        return <AnswerRows fields={step.fields} values={answer} />;
    const entries = answer.entries ?? [];
    return (
        <div className="intake-review__entries">
            {step.gate && (
                <AnswerRows
                    fields={[
                        {
                            name: step.gate.name,
                            label: step.gate.question,
                            type: "yesNo",
                        },
                    ]}
                    values={answer}
                />
            )}
            {entries.map((entry, index) => (
                <div key={index} className="intake-review__entry">
                    <p className="intake-review__entry-label">
                        Entry {index + 1}
                    </p>
                    <AnswerRows fields={step.fields} values={entry} />
                </div>
            ))}
            {!step.gate && entries.length === 0 && (
                <p className="intake-review__empty">—</p>
            )}
        </div>
    );
}
