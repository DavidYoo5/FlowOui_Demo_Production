import { cn } from "@/lib/utils";
import "./UnreadDot.css";

// Small red dot for "something new" (BEM block: .unread-dot): unread notifications, and the
// Updates & Memo link in the sidebar. Screen readers hear `label` instead of seeing the dot.
export function UnreadDot({ label = "New", className }) {
    return (
        <span className={cn("unread-dot", className)}>
            <span className="visually-hidden">{label}</span>
        </span>
    );
}
