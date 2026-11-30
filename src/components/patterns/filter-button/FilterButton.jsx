"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import "./FilterButton.css";

// Toggle pill for filtering (BEM block: .filter-button). Use several in a row; the parent owns the selected state.
// Active (.filter-button--active): primary outline with a check; inactive: grey outline. count shows as "Label (3)".
export function FilterButton({
    label,
    count,
    active = false,
    onClick,
    className,
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                "filter-button",
                active && "filter-button--active",
                className,
            )}
        >
            {active && (
                <Check
                    className="filter-button__check"
                    strokeWidth={3}
                    aria-hidden
                />
            )}
            {label}
            {count != null && <span>({count})</span>}
        </button>
    );
}
