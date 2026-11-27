// What staff should check in each intake section (the Review intake page's "Review guidance").
// Keyed by intake category id (data/intake-steps.js).
//   intro   the short line under the heading
//   check   { title, body }: the tinted tip box
// Placeholder wording: confirm with the case team.
export const REVIEW_GUIDANCE = {
    personal: {
        intro: "Compare legal names, date of birth and citizenship with the passport provided.",
        check: {
            title: "Check name consistency",
            body: "Confirm the names match the passport exactly, including any middle name. Add feedback if clarification is needed.",
        },
    },
    family: {
        intro: "Check marital status, partner and family members are complete and consistent.",
        check: {
            title: "Check every family member",
            body: "Each parent, child and sibling needs a name, date of birth and current address. Previous relationships need dates.",
        },
    },
    address: {
        intro: "Check the address history covers the required period without gaps.",
        check: {
            title: "Check for gaps",
            body: "From and to dates should run on from each other. Ask the client to explain any period that's missing.",
        },
    },
    education: {
        intro: "Check schooling, the credential assessment and language test match the documents.",
        check: {
            title: "Check dates and results",
            body: "Program dates, completion dates and language test scores should match the certificates uploaded.",
        },
    },
    employment: {
        intro: "Check current and previous jobs cover the period with titles and dates.",
        check: {
            title: "Check for gaps in work history",
            body: "Any time between jobs should be explained (studying, travelling, unemployed).",
        },
    },
    travel: {
        intro: "Check trips list countries, dates and the purpose of each visit.",
        check: {
            title: "Check against the passport",
            body: "Travel dates should line up with the stamps and visas in the passport pages provided.",
        },
    },
    immigration: {
        intro: "Check past applications, refusals and any removal are fully explained.",
        check: {
            title: "Check refusals carefully",
            body: "Every refusal needs the country, date and reason. Ask for the refusal letter if it isn't on file.",
        },
    },
    background: {
        intro: "Check answers about criminal, security and medical history.",
        check: {
            title: "Check every Yes has an explanation",
            body: "Any Yes answer needs details. Flag anything that may need a consultant's attention.",
        },
    },
};

// Shown under every section's guidance.
export const REVIEW_SCOPE_NOTE =
    "Completing intake review checks the information received. It does not approve the immigration application.";
