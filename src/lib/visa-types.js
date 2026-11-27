// Visa types staff can assign to a client (staff client page, invitations).
// `value` is what's saved in profiles.visa_type; show `label` to people.
export const VISA_TYPES = [
    { value: "study_permit", label: "Study permit" },
    { value: "work_permit", label: "Work permit" },
    {
        value: "post_graduation_work_permit",
        label: "Post-graduation work permit",
    },
    { value: "visitor_visa", label: "Visitor visa" },
    { value: "super_visa", label: "Super visa" },
    { value: "express_entry", label: "Permanent residence (Express Entry)" },
    { value: "provincial_nominee", label: "Provincial nominee program" },
    { value: "family_sponsorship", label: "Family sponsorship" },
    { value: "citizenship", label: "Citizenship" },
];

const LABELS = Object.fromEntries(
    VISA_TYPES.map((type) => [type.value, type.label]),
);

export const isVisaType = (value) => value in LABELS;

// "study_permit" → "Study permit". Unknown or empty → `fallback`.
export const visaTypeLabel = (value, fallback = "Not assigned yet") =>
    LABELS[value] ?? fallback;
