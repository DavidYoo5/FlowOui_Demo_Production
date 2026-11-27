import Link from "next/link";
import { cn } from "@/lib/utils";
import "./ProgressCard.css";

const STATUS_LABEL = {
    not_started: "Not started",
    in_progress: "In progress",
    complete: "Completed",
};

// Status summary card (BEM block: .progress-card), e.g. "Client Intake" with a "Completed" badge and counts.
// `icon` is a rendered element: <ProgressCard icon={<FileText />} ... />
// status: "not_started" | "in_progress" | "complete"  → .progress-card__badge--<status>
// tone: icon tile colour, "lime" | "sky"              → .progress-card__tile--<tone>
// With href the whole card is a link (.progress-card--link) and highlights on hover.
export function ProgressCard({
    icon,
    tone = "lime",
    status,
    title,
    summary,
    href,
    className,
}) {
    const Wrapper = href ? Link : "div";
    return (
        <Wrapper
            href={href}
            className={cn(
                "progress-card",
                href && "progress-card--link",
                className,
            )}
        >
            <div className="progress-card__header">
                {icon && (
                    <span
                        aria-hidden
                        className={cn(
                            "progress-card__tile",
                            `progress-card__tile--${tone}`,
                        )}
                    >
                        {icon}
                    </span>
                )}
                <div className="progress-card__heading">
                    {status && (
                        <span
                            className={cn(
                                "progress-card__badge",
                                `progress-card__badge--${status}`,
                            )}
                        >
                            {STATUS_LABEL[status]}
                        </span>
                    )}
                    <h2 className="progress-card__title">{title}</h2>
                </div>
            </div>
            {summary && <p className="progress-card__summary">{summary}</p>}
        </Wrapper>
    );
}
