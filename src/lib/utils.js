// Joins class names, skipping empty ones: cn("button", primary && "button--primary", className).
export function cn(...classes) {
    return classes.filter(Boolean).join(" ");
}
