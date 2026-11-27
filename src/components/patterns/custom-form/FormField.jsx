import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/utils";
import "./CustomForm.css";

// Label + control + error text (BEM block: .form-field). Put the input (e.g. ui/Input) in children
// with a matching id. 8px between label and control; the error is small red text lined up with
// the input's text. The error has id `${id}-error`, so the control can point at it with aria-describedby.
// `hidden` keeps the field on the page but out of sight (e.g. a follow-up question that doesn't apply).
export function FormField({ id, label, error, hidden, children, className }) {
    return (
        <div className={cn("form-field", className)} hidden={hidden}>
            {label && <Label htmlFor={id}>{label}</Label>}
            {children}
            {error && (
                <p
                    id={`${id}-error`}
                    role="alert"
                    className="form-field__error"
                >
                    {error}
                </p>
            )}
        </div>
    );
}
