import { cn } from "@/lib/utils";
import "./Checkbox.css";

// Native checkbox, 20px, ticked in the primary blue (BEM block: .checkbox).
// Pair it with a <label htmlFor> (or wrap it in one).
export function Checkbox({ className, ...props }) {
    return (
        <input
            type="checkbox"
            className={cn("checkbox", className)}
            {...props}
        />
    );
}
