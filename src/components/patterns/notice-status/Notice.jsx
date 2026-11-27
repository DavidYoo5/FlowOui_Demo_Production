import Link from "next/link";
import { cn } from "@/lib/utils";
import "./Notice.css";

// One notification row (BEM block: .notice), e.g. "New feature released · 30m ago".
// variant: "info" (blue tint, .notice--info) | "success" (lime tint, .notice--success)
// `href` makes the row a link.
export function Notice({
    title,
    message,
    time,
    variant = "info",
    href,
    className,
}) {
    const Wrapper = href ? Link : "div";
    return (
        <Wrapper
            href={href}
            className={cn("notice", `notice--${variant}`, className)}
        >
            <div className="notice__header">
                <p className="notice__title">{title}</p>
                {time && <time className="notice__time">{time}</time>}
            </div>
            {message && <p>{message}</p>}
        </Wrapper>
    );
}
