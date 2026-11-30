import Image from "next/image";
import { cn } from "@/lib/utils";
import "./JourneyStepper.css";

// Mark per step state; sizes differ so the current step stands out.
const MARK = {
    done: { src: "/overview/step-done.svg", size: 30 },
    current: { src: "/overview/step-current.svg", size: 38 },
    upcoming: { src: "/overview/step-upcoming.svg", size: 24 },
};

// "Your application journey" checkpoints, left to right (BEM block: .journey).
// steps: labels, e.g. ["Onboarding", "Intake", ...]; currentStep is 1-based.
// Steps before it are done (joined by lime lines), the rest are grey.
export function JourneyStepper({ steps, currentStep, className }) {
    return (
        <ol className={cn("journey", className)}>
            {steps.map((label, index) => {
                const position = index + 1;
                const state =
                    position < currentStep
                        ? "done"
                        : position === currentStep
                          ? "current"
                          : "upcoming";
                const { src, size } = MARK[state];
                return (
                    <li
                        key={label}
                        aria-current={state === "current" ? "step" : undefined}
                        className="journey__step"
                    >
                        {/* Line to the next step, drawn from this mark's centre */}
                        {position < steps.length && (
                            <span
                                aria-hidden
                                className={cn(
                                    "journey__line",
                                    position < currentStep &&
                                        "journey__line--done",
                                )}
                            />
                        )}
                        <span className="journey__mark">
                            <Image
                                src={src}
                                alt=""
                                width={size}
                                height={size}
                            />
                        </span>
                        <span className="journey__label">
                            {label}
                            {state === "done" && (
                                <span className="visually-hidden"> (done)</span>
                            )}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}
