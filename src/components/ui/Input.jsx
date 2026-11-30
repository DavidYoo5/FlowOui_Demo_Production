import { cn } from "@/lib/utils";
import "./Input.css";

// Date and month pickers get a sensible range by default. Without a max, browsers let the year
// run to six digits (up to 275760); with one, the year stays at four. Pass min / max to narrow it.
const DATE_RANGE = {
    date: { min: "1900-01-01", max: "2099-12-31" },
    month: { min: "1900-01", max: "2099-12" },
};

// Phone numbers: 10 digits, nothing else. Spaces, dashes, brackets and + are removed as you type
// or paste, and a leading country code 1 is dropped ("+1 (604) 555-0100" → "6045550100").
// No maxLength: it would cut a pasted "+1 604 555 0100" before the digits are picked out.
const PHONE_DIGITS = 10;

function keepPhoneDigits(event) {
    const input = event.currentTarget;
    let digits = input.value.replace(/\D/g, "");
    if (digits.length === PHONE_DIGITS + 1 && digits.startsWith("1"))
        digits = digits.slice(1);
    digits = digits.slice(0, PHONE_DIGITS);
    if (digits !== input.value) input.value = digits;
}

// Pill text field (BEM block: .input), 48px tall, fills its container.
// Red border when aria-invalid is set. Styles in Input.css.
// type="tel" takes 10 digits only and brings up the number keypad on phones.
//   variant  "field" (default) | "filter" (filter bars: soft border, smaller text)  → .input--filter
export function Input({
    className,
    type,
    onInput,
    variant = "field",
    ...props
}) {
    const phone =
        type === "tel"
            ? {
                  inputMode: "numeric",
                  autoComplete: "tel-national",
                  onInput: (event) => {
                      keepPhoneDigits(event);
                      onInput?.(event);
                  },
              }
            : { onInput };
    return (
        <input
            type={type}
            {...DATE_RANGE[type]}
            {...phone}
            {...props}
            className={cn(
                "input",
                variant === "filter" && "input--filter",
                className,
            )}
        />
    );
}
