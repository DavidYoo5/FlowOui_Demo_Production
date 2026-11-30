import { cn } from "@/lib/utils";
import "./Textarea.css";

// Multi-line text field (BEM block: .textarea): same look as Input, taller, with rounded corners.
// Red border when aria-invalid is set. Styles in Textarea.css.
export function Textarea({ className, ...props }) {
    return <textarea className={cn("textarea", className)} {...props} />;
}
