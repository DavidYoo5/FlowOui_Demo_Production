import Link from "next/link";
import { UnreadDot } from "@/components/ui/UnreadDot";
import { cn } from "@/lib/utils";
import "./Notice.css";

// One notification row (BEM block: .notice), e.g. "New feature released · 30m ago".
// variant: "info" (blue tint, .notice--info) | "success" (lime tint, .notice--success)
// `href` makes the row a link. `unread` adds a red dot before the title.
export function Notice({
    title,
    message,
    time,
    variant = "info",
    href,
    unread = false,
    className,
}) {
    const Wrapper = href ? Link : "div";
    return (
        <Wrapper
            href={href}
            className={cn("notice", `notice--${variant}`, className)}
        >
            <div className="notice__header">
                <p className="notice__title">
                    {unread && <UnreadDot label="Unread" />}
                    {title}
                </p>
                {time && <time className="notice__time">{time}</time>}
            </div>
            {message && <p>{message}</p>}
        </Wrapper>
    );
}
