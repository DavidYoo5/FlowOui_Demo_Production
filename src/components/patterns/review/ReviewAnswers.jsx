import {
    draftIntakeChanges,
    requestIntakeChanges,
} from "@/app/staff/review/actions";
import { RequestChangesDialog } from "@/components/patterns/review/RequestChangesDialog";
import { getCategorySteps, hasEntries, isFieldDisabled } from "@/lib/intake";
import { feedTime } from "@/lib/updates";
import "./Review.css";

const YES_NO = { yes: "Yes", no: "No" };
const show = (field, value) =>
    (field.type === "yesNo" ? YES_NO[value] : value) || "Not provided";

// One intake section's answers for review (BEM block: .review-answers): every step, every answer,
// with "Add feedback" beside each one and any request already sent for it.
//   requests   review_requests for this client (lib/review-queue.js getIntakeReview)
//   canRequest false hides the Add feedback buttons (intake not sent yet)
export function ReviewAnswers({
    client,
    category,
    answers,
    requests,
    canRequest,
}) {
    const clientName = client.full_name || client.email;
    const feedback = (step, field) => {
        const label = field
            ? `${category.label} / ${field.label}`
            : `${category.label} / ${step.title}`;
        return (
            canRequest && (
                <RequestChangesDialog
                    action={requestIntakeChanges}
                    draftAction={draftIntakeChanges}
                    trigger="small"
                    triggerLabel="Add feedback"
                    about={{ title: `${clientName} · ${label}` }}
                    fields={{
                        clientId: client.id,
                        stepId: step.id,
                        fieldName: field?.name ?? "",
                        category: category.id,
                        label,
                    }}
                />
            )
        );
    };
    const requestsFor = (step, field) =>
        requests.filter(
            (r) =>
                r.step_id === step.id &&
                (field ? r.field_name === field.name : !r.field_name),
        );

    return (
        <div className="review-answers">
            {getCategorySteps(category.id).map((step) => {
                const answer = answers[step.id] ?? {};
                return (
                    <section key={step.id} className="review-answers__step">
                        <h3 className="review-answers__step-title">
                            {step.title}
                        </h3>
                        <RequestNotes requests={requestsFor(step, null)} />

                        {hasEntries(step) ? (
                            <>
                                {step.gate && (
                                    <Row
                                        label={step.gate.question}
                                        value={show(
                                            { type: "yesNo" },
                                            answer[step.gate.name],
                                        )}
                                    />
                                )}
                                {(answer.entries ?? []).map((entry, index) => (
                                    <div
                                        key={index}
                                        className="review-answers__entry"
                                    >
                                        <p className="review-answers__entry-label">
                                            Entry {index + 1}
                                        </p>
                                        {step.fields
                                            .filter(
                                                (f) =>
                                                    !isFieldDisabled(f, entry),
                                            )
                                            .map((field) => (
                                                <Row
                                                    key={field.name}
                                                    label={field.label}
                                                    value={show(
                                                        field,
                                                        entry[field.name],
                                                    )}
                                                />
                                            ))}
                                    </div>
                                ))}
                                {step.repeatable && !answer.entries?.length && (
                                    <Row label="Entries" value="None added" />
                                )}
                                <div className="review-answers__step-feedback">
                                    {feedback(step, null)}
                                </div>
                            </>
                        ) : (
                            step.fields
                                .filter((f) => !isFieldDisabled(f, answer))
                                .map((field) => (
                                    <Row
                                        key={field.name}
                                        label={field.label}
                                        value={show(field, answer[field.name])}
                                        empty={!answer[field.name]}
                                    >
                                        <RequestNotes
                                            requests={requestsFor(step, field)}
                                        />
                                        {feedback(step, field)}
                                    </Row>
                                ))
                        )}
                    </section>
                );
            })}
        </div>
    );
}

function Row({ label, value, empty, children }) {
    return (
        <div className="review-answers__row">
            <p className="review-answers__label">{label}</p>
            <p
                className={
                    empty
                        ? "review-answers__value review-answers__value--empty"
                        : "review-answers__value"
                }
            >
                {value}
            </p>
            {children}
        </div>
    );
}

// Requests already sent about this answer: open ones first, then answered ones.
function RequestNotes({ requests }) {
    if (!requests.length) return null;
    return requests.map((request) => (
        <div
            key={request.id}
            className={
                request.resolved_at
                    ? "review-answers__request review-answers__request--resolved"
                    : "review-answers__request"
            }
        >
            <p
                className="review-answers__request-meta"
                suppressHydrationWarning
            >
                {request.resolved_at
                    ? "Earlier request · answered"
                    : "Change requested"}{" "}
                · {request.created_by_name} · {feedTime(request.created_at)}
            </p>
            <p>{request.message}</p>
        </div>
    ));
}
