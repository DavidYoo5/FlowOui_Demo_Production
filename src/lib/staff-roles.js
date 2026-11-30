// Staff roles, stored in profiles.job_title (the database only accepts these, or "" for not chosen).
// RCIC: Regulated Canadian Immigration Consultant.
export const STAFF_ROLES = [
    { value: "Admin", label: "Admin" },
    {
        value: "RCIC",
        label: "RCIC (Regulated Canadian Immigration Consultant)",
    },
];

// What to show under a staff member's name: their role, or "Staff" until they choose one.
export const staffRoleLabel = (jobTitle) => jobTitle || "Staff";
