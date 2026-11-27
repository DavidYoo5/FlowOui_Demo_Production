import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import "./Select.css";

// Native dropdown in the same 48px pill as Input, with a chevron on the right (BEM block: .select).
// Pass <option>s as children. className and props go to the <select> itself (.select__control).
//   variant  "field" (default, form fields: blue border) | "filter" (filter bars: soft border,
//            smaller muted text, like the search box beside it)  → .select--filter
export function Select({ className, children, variant = "field", ...props }) {
    return (
        <div className={cn("select", variant === "filter" && "select--filter")}>
            <select className={cn("select__control", className)} {...props}>
                {children}
            </select>
            <ChevronDown aria-hidden className="select__icon" />
        </div>
    );
}
