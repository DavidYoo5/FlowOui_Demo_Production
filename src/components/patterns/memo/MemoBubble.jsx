import Image from "next/image";
import Link from "next/link";
import { Bot } from "lucide-react";
import { cn } from "@/lib/utils";
import "./MemoBubble.css";

// Avatar + speech bubble with its tail under the corner nearest the avatar (BEM block: .memo-bubble).
// side: "left" (the other person) | "right" (you, .memo-bubble--right).
// compact: smaller avatar and text, for the memo feed (.memo-bubble--compact).
// No avatarSrc → the author's initials. robot: the app wrote it (welcome memo, automatic notes) →
// a robot instead of a person. `href` makes the bubble a link; `linkLabel` is underlined at its end.
export function MemoBubble({
    avatarSrc,
    authorName = "",
    caption,
    message,
    href,
    linkLabel,
    side = "left",
    compact = false,
    robot = false,
}) {
    const body = (
        <>
            {message}
            {linkLabel && (
                <span className="memo-bubble__link-label"> {linkLabel}</span>
            )}
        </>
    );

    return (
        <div
            className={cn(
                "memo-bubble",
                side === "right" && "memo-bubble--right",
                compact && "memo-bubble--compact",
            )}
        >
            <div className="memo-bubble__author">
                {robot ? (
                    <span
                        role="img"
                        aria-label={authorName || "FlowOui"}
                        className="memo-bubble__avatar memo-bubble__avatar--robot"
                    >
                        <Bot aria-hidden />
                    </span>
                ) : avatarSrc ? (
                    <Image
                        src={avatarSrc}
                        alt={authorName}
                        width={66}
                        height={66}
                        className="memo-bubble__avatar"
                    />
                ) : (
                    <span
                        role="img"
                        aria-label={authorName}
                        className="memo-bubble__avatar memo-bubble__avatar--initials"
                    >
                        {authorName
                            .split(" ")
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                    </span>
                )}
                {caption && (
                    <span className="memo-bubble__caption">{caption}</span>
                )}
            </div>
            <div className="memo-bubble__body">
                <Image
                    src="/overview/memo-tail.svg"
                    alt=""
                    width={45}
                    height={41}
                    className="memo-bubble__tail"
                />
                {href ? (
                    <Link href={href} className="memo-bubble__text">
                        {body}
                    </Link>
                ) : (
                    <p className="memo-bubble__text">{body}</p>
                )}
            </div>
        </div>
    );
}
