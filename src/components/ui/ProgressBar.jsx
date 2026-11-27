import { cn } from "@/lib/utils";
import "./ProgressBar.css";

// Thin progress bar: light track, blue-to-lime gradient fill (BEM block: .progress-bar). value is a percent (0–100).
//   size  "md" (default, 8px) | "lg" (12px)  → .progress-bar--lg
// Pass aria-label (or aria-labelledby) so screen readers know what it measures.
export function ProgressBar({ value = 0, size = "md", className, ...props }) {
    const percent = Math.min(100, Math.max(0, value));
    return (
        <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            className={cn(
                "progress-bar",
                size === "lg" && "progress-bar--lg",
                className,
            )}
            {...props}
        >
            <div
                className="progress-bar__fill"
                style={{
                    width: `${percent}%`,
                    // The gradient spans the whole track, so a short bar is mostly blue and only a
                    // full bar reaches lime: stretch the fill's background to the track's width.
                    backgroundSize:
                        percent > 0
                            ? `${(100 / percent) * 100}% 100%`
                            : undefined,
                }}
            />
        </div>
    );
}
