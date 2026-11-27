import Link from "next/link";
import { cn } from "@/lib/utils";
import "./Button.css";

// Pill button (BEM block: .button). Styles in Button.css.
//   variant    "primary" (default, blue) | "secondary" (light with border)  → .button--primary / --secondary
//   size       "md" (default, 48px) | "sm" (32px, for actions inside a table row) → .button--sm
//   wide       extra side padding (40px), for the main action of a form    → .button--wide
//   fullWidth  fills its container                                         → .button--full-width
// Pass href to get a link that looks like a button: <Button href={ROUTES.client.intake}>
export function Button({
    variant = "primary",
    size = "md",
    wide = false,
    fullWidth = false,
    href,
    className,
    children,
    ...props
}) {
    const classes = cn(
        "button",
        `button--${variant}`,
        size === "sm" && "button--sm",
        wide && "button--wide",
        fullWidth && "button--full-width",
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
        // type="button" comes before {...props} so <Button type="submit"> can override it
        <button type="button" className={classes} {...props}>
            {children}
        </button>
    );
}
