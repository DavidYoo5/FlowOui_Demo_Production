// Dates typed into one box as YYYY-MM-DD (see ui/DateInput.jsx), with no UI.
// Saved dates look like "2030-05-15" (or "2030-05" for month fields), the same as a browser date field.

const YEAR_MIN = 1900;
const YEAR_MAX = 2099;

const pad = (number) => String(number).padStart(2, "0");

// "2030-05-15" → { year: "2030", month: "05", day: "15" }; empty parts are "".
export function splitDate(value) {
    const [year = "", month = "", day = ""] = String(value ?? "").split("-");
    return { year, month, day };
}

// Today as "YYYY-MM-DD" in the person's own time zone, for dates that can't be in the future.
export function today() {
    const now = new Date();
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// What someone typed → the box's tidy text, dashes added: "20300515" → "2030-05-15".
// Digits fill the year (4), then month (2), then day (2); extra digits are dropped. A typed
// separator (- / . or space) ends the part early, so "2030-5-15" works too (5 becomes 05).
// Letters and other characters are ignored.
// withDay false is a month field: "202003" → "2020-03".
export function formatTypedDate(raw, { withDay = true } = {}) {
    const sizes = withDay ? [4, 2, 2] : [4, 2];
    // A month can't start with 2-9 and a day can't start with 4-9, so those digits are "05", "07"…
    const highestFirstDigit = [9, 1, 3];
    const parts = [""];
    for (const char of String(raw ?? "")) {
        let index = parts.length - 1;
        if (/\d/.test(char)) {
            if (parts[index].length >= sizes[index]) {
                if (index === sizes.length - 1) continue; // full: drop extra digits
                parts.push("");
                index += 1;
            }
            parts[index] +=
                parts[index] === "" && Number(char) > highestFirstDigit[index]
                    ? `0${char}`
                    : char;
        } else if (
            /[-/. ]/.test(char) &&
            parts[index] &&
            index < sizes.length - 1
        ) {
            // A separator: finish this part ("5" → "05") and start the next.
            if (index > 0) parts[index] = parts[index].padStart(2, "0");
            parts.push("");
        }
    }
    return parts.join("-");
}

// The box's text → { value, state, message }.
//   state "empty"       nothing typed: value ""
//         "incomplete"  some of it missing (or a short year): value ""
//         "invalid"     all there but not a real date in range: value "", message says why
//         "ok"          value is the date to save
// withDay false is a month field (year + month). max is the latest allowed date, same format.
export function combineDate(
    { year, month, day = "" },
    { withDay = true, max } = {},
) {
    const parts = withDay ? [year, month, day] : [year, month];
    if (parts.every((part) => !part)) return { value: "", state: "empty" };
    if (
        year.length !== 4 ||
        month.length !== 2 ||
        (withDay && day.length !== 2)
    )
        return { value: "", state: "incomplete" };

    const y = Number(year);
    const m = Number(month);
    const d = withDay ? Number(day) : 1;
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (m < 1 || m > 12 || d < 1 || d > daysInMonth) {
        return {
            value: "",
            state: "invalid",
            message: withDay
                ? "This date doesn't exist. Check the month and day."
                : "Enter a month from 01 to 12.",
        };
    }
    if (y < YEAR_MIN || y > YEAR_MAX) {
        return {
            value: "",
            state: "invalid",
            message: `Enter a year between ${YEAR_MIN} and ${YEAR_MAX}.`,
        };
    }
    const value = withDay ? `${year}-${month}-${day}` : `${year}-${month}`;
    if (max && value > max) {
        return {
            value: "",
            state: "invalid",
            message: "This date can't be in the future.",
        };
    }
    return { value, state: "ok" };
}
