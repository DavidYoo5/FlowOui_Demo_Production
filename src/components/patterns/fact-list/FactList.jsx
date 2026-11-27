import { cn } from "@/lib/utils";
import "./FactList.css";

// Read-only label / value pairs in two columns from 768px (BEM block: .fact-list):
// a client's contact details, "Your application" on the profile page.
//   facts  [["Email", "maya@example.com"], ["Phone", "—"], ...]
export function FactList({ facts, className }) {
    return (
        <dl className={cn("fact-list", className)}>
            {facts.map(([label, value]) => (
                <div key={label}>
                    <dt className="fact-list__label">{label}</dt>
                    <dd className="fact-list__value">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
