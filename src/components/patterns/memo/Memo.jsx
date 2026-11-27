import { MemoBubble } from "@/components/patterns/memo/MemoBubble";
import { cn } from "@/lib/utils";
import "./Memo.css";

// "Memo from Staff" card (BEM block: .memo-card): avatar + speech bubble. `href` makes the bubble a link.
// The bubble's tail sits by the avatar; `linkLabel` is the underlined call to action at its end.
// The avatar + bubble is MemoBubble, shared with the Updates & Memo feed. robot: written by the app.
export function Memo({
    title = "Memo from Staff",
    avatarSrc,
    avatarAlt = "",
    message,
    href,
    linkLabel,
    robot = false,
    className,
}) {
    return (
        <section className={cn("memo-card", className)}>
            <h2 className="memo-card__title">{title}</h2>
            <MemoBubble
                avatarSrc={avatarSrc}
                authorName={avatarAlt}
                message={message}
                href={href}
                linkLabel={linkLabel}
                robot={robot}
            />
        </section>
    );
}
