import Link from "next/link";
import { ArrowUpRight, Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import "./SectionRow.css";

// One intake section in "Your sections" (BEM block: .section-row): number (or a check once
// complete), title and status, then an arrow. The whole row links into the section.
export function SectionRow({
    href,
    number,
    title,
    status,
    complete = false,
    className,
}) {
    return (
        <Link
            href={href}
            className={cn(
                "section-row",
                complete && "section-row--complete",
                className,
            )}
        >
            <span className="section-row__number">
                {complete ? (
                    <Check
                        className="section-row__check"
                        aria-label="Complete"
                    />
                ) : (
                    number
                )}
            </span>
            <span className="section-row__text">
                <span className="section-row__title">{title}</span>
                {status && (
                    <span className="section-row__status">{status}</span>
                )}
            </span>
            {complete ? (
                <ArrowUpRight className="section-row__arrow" aria-hidden />
            ) : (
                <ChevronRight
                    className="section-row__arrow section-row__arrow--chevron"
                    aria-hidden
                />
            )}
        </Link>
    );
}
