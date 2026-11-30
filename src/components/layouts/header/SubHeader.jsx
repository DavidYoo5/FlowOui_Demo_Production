import { cn } from "@/lib/utils";
import "./Header.css";

// Line under the title, e.g. "Study permit / Application FO-2026-014" (BEM block: .page-subtitle).
export function SubHeader({ children, className }) {
    return <p className={cn("page-subtitle", className)}>{children}</p>;
}
