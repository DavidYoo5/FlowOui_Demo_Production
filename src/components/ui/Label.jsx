import { cn } from "@/lib/utils";
import "./Label.css";

// Field label, 16px navy (BEM block: .label). Link it to a control with htmlFor.
export function Label({ className, children, ...props }) {
    return (
        <label {...props} className={cn("label", className)}>
            {children}
        </label>
    );
}
