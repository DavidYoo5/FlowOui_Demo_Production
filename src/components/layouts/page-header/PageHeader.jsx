import { Header } from "@/components/layouts/header/Header";
import { SubHeader } from "@/components/layouts/header/SubHeader";
import { cn } from "@/lib/utils";
import "./PageHeader.css";

// Consistent top-of-main block (BEM block: .page-header): Header + optional SubHeader + optional actions.
// Optional eyebrow: the small line above the title, e.g. a client's application number.
export function PageHeader({ eyebrow, title, subtitle, actions, className }) {
    return (
        <header className={cn("page-header", className)}>
            <div className="page-header__text">
                {eyebrow && <p className="page-header__eyebrow">{eyebrow}</p>}
                <Header>{title}</Header>
                {subtitle && <SubHeader>{subtitle}</SubHeader>}
            </div>
            {actions}
        </header>
    );
}
