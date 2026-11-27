import Image from "next/image";
import { cn } from "@/lib/utils";
import "./Avatar.css";

// Round profile picture (BEM block: .avatar). Shows the person's initials on a soft blue circle
// when there's no picture yet.
//   src   picture URL (profiles.avatar_url), or "" / undefined for initials
//   name  the person's name, for the initials and the alt text
//   size  "md" (40px, default) | "lg" (96px, profile page)  → .avatar--lg
//   pixels  the image resolution to load, when `className` draws it at another size (memo bubbles)
export function Avatar({ src, name = "", size = "md", pixels, className }) {
    pixels ??= size === "lg" ? 96 : 40;
    const initials =
        name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0].toUpperCase())
            .join("") || "?";
    return (
        <span
            className={cn("avatar", size === "lg" && "avatar--lg", className)}
        >
            {src ? (
                <Image
                    src={src}
                    alt={name ? `${name}'s profile picture` : "Profile picture"}
                    width={pixels}
                    height={pixels}
                    className="avatar__image"
                />
            ) : (
                <span aria-hidden className="avatar__initials">
                    {initials}
                </span>
            )}
        </span>
    );
}
