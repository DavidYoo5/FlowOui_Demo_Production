"use client";

import { Memo } from "@/components/patterns/memo/Memo";
import { getIntakeAnswers, getIntakeMeta } from "@/data/intake-data";
import { getFirstName } from "@/data/session-user";
import { getNextIncompleteStep } from "@/lib/intake";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";

// The advisor's note on the overview, pointing the client at their next intake move.
// ponytail: intake-only until staff can leave real memos; then show the latest one first.
function memoFor(
    answers,
    { submittedAt, changesRequested, reviewed },
    profile,
) {
    const next = getNextIncompleteStep(answers);
    if (changesRequested) {
        return {
            message:
                "I've asked for a change to your intake. Update the marked answers, then submit it again.",
            href: ROUTES.client.intake,
            linkLabel: "See what to change",
        };
    }
    if (submittedAt && reviewed) {
        return {
            message:
                "I've checked every section of your intake. Thanks! I'll be in touch about the next steps.",
            href: ROUTES.client.intakeReview,
            linkLabel: "View my intake",
        };
    }
    if (submittedAt) {
        return {
            message:
                "Thanks for sending your intake! We're reviewing it and will let you know if anything needs changing.",
            href: ROUTES.client.intakeReview,
            linkLabel: "View my intake",
        };
    }
    if (Object.keys(answers).length === 0) {
        return {
            message: `Welcome, ${getFirstName(profile)}! Start with your intake so we can review your information.`,
            href: `${ROUTES.client.intake}/${next.id}`,
            linkLabel: "Start my intake",
        };
    }
    if (next) {
        return {
            message: `Your answers so far are saved. Next up: ${next.title}.`,
            href: `${ROUTES.client.intake}/${next.id}`,
            linkLabel: "Continue my intake",
        };
    }
    return {
        message:
            "Every section is filled in. Check your answers, then submit them to us.",
        href: ROUTES.client.intakeReview,
        linkLabel: "Review and submit",
    };
}

export function IntakeMemo() {
    const data = useClientData();
    if (!data) return null;
    return (
        // Written by the app from the client's progress, so it comes from the FlowOui robot.
        <Memo
            title="From FlowOui"
            robot
            avatarAlt="FlowOui"
            {...memoFor(
                getIntakeAnswers(data),
                getIntakeMeta(data),
                data.profile,
            )}
        />
    );
}
