"use client";

import { useClientData } from "@/data/client-data";
import { formatDate } from "@/lib/format";
import { visaTypeLabel } from "@/lib/visa-types";
import "./ApplicationInfo.css";

// The client's visa type and application number, e.g. "Study permit / Application FO-2026-014".
// Staff set the visa type (staff client page); until then it says so.
//   separator  " / " (default) or " · " for eyebrows
export function ApplicationLabel({ separator = " / " }) {
    const data = useClientData();
    if (!data) return null;
    const { visa_type, application_ref } = data.profile;
    const parts = [visaTypeLabel(visa_type, "Visa type not assigned yet")];
    if (application_ref) parts.push(`Application ${application_ref}`);
    return parts.join(separator);
}

// "Visa type: … / Due date: …" list for the overview's application info card
// (BEM block: .application-info).
export function ApplicationInfo() {
    const data = useClientData();
    if (!data) return null;
    const { visa_type, due_date, application_ref } = data.profile;
    const rows = [
        ["Visa type", visaTypeLabel(visa_type)],
        ["Due date", formatDate(due_date)],
        ["Application", application_ref ?? "—"],
    ];
    return (
        <dl className="application-info">
            {rows.map(([label, value]) => (
                <div key={label} className="application-info__row">
                    <dt>{label}:</dt>
                    <dd>{value}</dd>
                </div>
            ))}
            {!visa_type && (
                <p className="application-info__hint">
                    Your case team will assign your visa type after reviewing
                    your file.
                </p>
            )}
        </dl>
    );
}
