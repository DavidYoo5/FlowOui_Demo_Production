import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import "./FormMessage.css";

const ICONS = { error: CircleAlert, success: CircleCheck, info: Info };

// Banner above or below a form (BEM block: .form-message): "Saved", "Check your email", errors.
// Renders nothing without children, so it can sit in a form and fill in when there's news.
//   variant  "error" (coral, role=alert) | "success" (lime) | "info" (sky)
export function FormMessage({ variant = "info", children, className }) {
    if (!children) return null;
    const Icon = ICONS[variant] ?? Info;
    return (
        <div
            role={variant === "error" ? "alert" : "status"}
            className={cn(
                "form-message",
                `form-message--${variant}`,
                className,
            )}
        >
            <Icon aria-hidden className="form-message__icon" />
            <div className="form-message__body">{children}</div>
        </div>
    );
}
