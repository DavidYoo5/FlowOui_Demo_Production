import { cn } from "@/lib/utils";
import "./CustomCard.css";

// Generic titled card container (BEM block: .card): application journey, application info, notifications...
// White, 14px radius, light border, 24px padding; children stack with 16px gaps.
//   borderless  hides the border (keeps the white card)  → .card--borderless
//   action      something on the right of the title, e.g. <TextLink href=…>All clients</TextLink>
// Pages add their own layout with className, e.g. className="client-overview__info-card".
export function CustomCard({
    title,
    icon,
    action,
    borderless = false,
    children,
    className,
}) {
    const heading = title && (
        <h2 className="card__title">
            {icon && (
                <span aria-hidden className="card__icon">
                    {icon}
                </span>
            )}
            {title}
        </h2>
    );
    return (
        <section
            className={cn("card", borderless && "card--borderless", className)}
        >
            {action ? (
                <div className="card__header">
                    {heading}
                    {action}
                </div>
            ) : (
                heading
            )}
            {children}
        </section>
    );
}
