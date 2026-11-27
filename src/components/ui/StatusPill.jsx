import { cn } from "@/lib/utils";
import "./StatusPill.css";

// Small rounded status label (BEM block: .status-pill): a document's status, "Pending",
// "Intake submitted"... Every status label in the app uses this, so they all look alike.
//   tone  "neutral" (sky) | "info" (blue text) | "warning" (peach) | "success" (lime) | "muted" (grey)
//         | "outline" (bordered, no fill)
// Document statuses carry their tone in CHECKLIST_STATUS (lib/checklist.js).
export function StatusPill({ tone = "neutral", children, className }) {
    return (
        <span className={cn("status-pill", `status-pill--${tone}`, className)}>
            {children}
        </span>
    );
}
