import Link from "next/link";
import { cn } from "@/lib/utils";
import "./TextLink.css";

// Blue semibold text link, underlined on hover (BEM block: .text-link): "Forgot password?",
// "Edit", "View file", "Resend"... Use this instead of styling links per component.
// With `href` it's a Next.js <Link>; without, a <button> (pass onClick). Icons in children are
// sized for you and sit 4px from the text.
//   size     "inherit" (default, the surrounding text size) | "sm" (14px)  → .text-link--sm
//   variant  "primary" (default, blue) | "danger" (red)                    → .text-link--danger
export function TextLink({
    href,
    size = "inherit",
    variant = "primary",
    className,
    children,
    ...props
}) {
    const classes = cn(
        "text-link",
        size === "sm" && "text-link--sm",
        variant === "danger" && "text-link--danger",
        className,
    );
    if (href) {
        return (
            <Link href={href} className={classes} {...props}>
                {children}
            </Link>
        );
    }
    return (
        <button type="button" className={classes} {...props}>
            {children}
        </button>
    );
}
