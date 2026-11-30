import { cn } from "@/lib/utils";
import "./Header.css";

// Page title, e.g. "Welcome back, Maya". 32px bold navy (BEM block: .page-title).
export function Header({ children, className }) {
    return <h1 className={cn("page-title", className)}>{children}</h1>;
}
