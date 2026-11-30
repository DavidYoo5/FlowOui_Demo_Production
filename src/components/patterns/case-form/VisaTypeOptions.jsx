import { VISA_TYPES } from "@/lib/visa-types";

// <option>s for a visa type <Select>, starting with an empty choice.
export function VisaTypeOptions({ emptyLabel = "Choose later" }) {
    return (
        <>
            <option value="">{emptyLabel}</option>
            {VISA_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                    {type.label}
                </option>
            ))}
        </>
    );
}
