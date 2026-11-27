import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import "./BackLink.css";

// "‹ My Intake" link back to the parent page (BEM block: .back-link).
export function BackLink({ href, children, className }) {
    return (
        <Link href={href} className={cn("back-link", className)}>
            <ChevronLeft className="back-link__icon" aria-hidden />
            {children}
        </Link>
    );
}
