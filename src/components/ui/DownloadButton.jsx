import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import "./Button.css";

// A button-looking link that downloads a file the server builds (case package, intake PDF).
// A plain <a download>, not Next's <Link>: Link would prefetch the URL in the background, which
// for these means building the file every time the button appears on screen.
//   variant  "primary" | "secondary" (default), like Button
export function DownloadButton({
    href,
    variant = "secondary",
    children,
    className,
}) {
    return (
        <a
            href={href}
            download
            className={cn("button", `button--${variant}`, className)}
        >
            <Download aria-hidden />
            {children}
        </a>
    );
}
