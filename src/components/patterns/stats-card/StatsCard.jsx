import { cn } from "@/lib/utils";
import "./StatsCard.css";

// Single metric tile (BEM block: .stats-card): icon + title, big number, short description.
//   icon   a lucide icon, shown in a small pale-lime square beside the title
//   hint   one short line under the number saying what it counts
export function StatsCard({ label, value, hint, icon, className }) {
    return (
        <div className={cn("stats-card", className)}>
            <p className="stats-card__header">
                {icon && (
                    <span aria-hidden className="stats-card__icon">
                        {icon}
                    </span>
                )}
                <span className="stats-card__label">{label}</span>
            </p>
            <p className="stats-card__value">{value}</p>
            {hint && <p className="stats-card__hint">{hint}</p>}
        </div>
    );
}
