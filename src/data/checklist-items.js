// The documents a client uploads, by visa type (Canadian IRCC categories; see lib/visa-types.js).
// Content is guidance for the client: confirm the exact list for each case with the case team.
//
//   DOCUMENTS            every document any visa type can ask for, by id
//   CHECKLIST_BY_VISA    which documents each visa type needs, in order
//   checklistFor(visa)   the full items for one client (core list when no visa type is set yet)
//   findChecklistItem(id)  one document's details (for labels), whatever the visa type
//
// Each document:
//   label, whyNeeded (one-line reason), hint (line under the title on its page),
//   provideIntro + provideItems (the "What to provide" card)
// In a visa type's list an entry is an id, or { id, optional, ...changes }:
//   optional  "If applicable": the client uploads it only if it applies to them; it never blocks
//             the checklist from being complete
//   changes   replace any of the fields above for that visa type (e.g. citizenship photos)
// Document ids are saved with each upload (documents.slug): don't rename them.

export const DOCUMENTS = {
    // ---- Core: most applications ------------------------------------------------
    passport: {
        label: "Passport",
        whyNeeded:
            "IRCC needs a valid passport to confirm your identity and nationality.",
        hint: "Upload a clear copy of your valid passport.",
        provideIntro: "A clear colour scan of your valid passport, including:",
        provideItems: [
            "The identity (photo) page",
            "Every page with stamps, visas or markings",
        ],
    },
    "digital-photo": {
        label: "Digital Photo",
        whyNeeded: "IRCC uses a recent photo to identify you.",
        hint: "Upload a recent passport-style photo.",
        provideIntro: "A recent photo that meets IRCC's photo specifications:",
        provideItems: [
            "Taken in the last 6 months, plain light background",
            "Your full face, neutral expression, no glasses",
        ],
    },
    "identity-documents": {
        label: "Identity & Civil Status Documents",
        whyNeeded: "Confirms who you are and your family situation.",
        hint: "Upload your birth certificate and any civil status documents.",
        provideIntro: "Official documents such as:",
        provideItems: [
            "Your birth certificate or national ID card",
            "Marriage certificate or divorce decree, if applicable",
        ],
    },
    "proof-of-funds": {
        label: "Proof of Financial Support",
        whyNeeded:
            "IRCC requires evidence you can support yourself during your stay.",
        hint: "Upload documents that show the funds available for your application.",
        provideIntro: "Documents showing you have enough money, such as:",
        provideItems: [
            "Bank statements for the last 4–6 months",
            "Pay slips or tax returns",
            "A sponsor's financial records, if someone supports you",
        ],
    },
    "police-certificate": {
        label: "Police Clearance Certificates",
        whyNeeded:
            "IRCC checks your criminal record in the countries you've lived in.",
        hint: "Upload a police certificate for each country where you lived 6+ months in a row since age 18.",
        provideIntro: "Official police certificates:",
        provideItems: [
            "One from each country where you lived 6 months or more in a row since turning 18",
            "A certified translation if it isn't in English or French",
        ],
    },
    "medical-exam": {
        label: "Medical Exam Confirmation",
        whyNeeded:
            "Some applications need a medical exam by an IRCC panel physician.",
        hint: "Upload the confirmation from your panel physician, if you had an exam.",
        provideIntro: "From your IRCC panel physician:",
        provideItems: [
            "The medical exam confirmation (IMM 1017B) or info sheet",
        ],
    },

    // ---- Visitor and super visa --------------------------------------------------
    "travel-itinerary": {
        label: "Travel Itinerary",
        whyNeeded: "Shows the purpose and length of your visit.",
        hint: "Upload your travel plans for the visit.",
        provideIntro: "Your travel plans, such as:",
        provideItems: [
            "A day-by-day itinerary",
            "Round-trip flight reservations",
            "Hotel bookings",
        ],
    },
    "invitation-letter": {
        label: "Letter of Invitation",
        whyNeeded: "Shows who you're visiting and that they'll host you.",
        hint: "Upload the letter from the person you're visiting.",
        provideIntro: "From your host in Canada:",
        provideItems: [
            "A signed letter with the details of your stay",
            "A copy of their status in Canada (passport, PR card or permit)",
        ],
    },
    "home-ties": {
        label: "Proof of Ties to Your Home Country",
        whyNeeded: "Shows IRCC you'll return home at the end of your visit.",
        hint: "Upload documents showing your job, property or family at home.",
        provideIntro: "Documents such as:",
        provideItems: [
            "An employment letter with your approved leave dates",
            "Property deeds or a business registration",
            "Proof of family commitments or studies at home",
        ],
    },
    "medical-insurance": {
        label: "Private Medical Insurance",
        whyNeeded:
            "Super visa applicants must have Canadian medical insurance.",
        hint: "Upload proof of private medical insurance from a qualifying insurer.",
        provideIntro: "Proof of insurance that:",
        provideItems: [
            "Covers you for at least one year from entry",
            "Is from a qualifying insurer, with coverage of at least $100,000",
        ],
    },
    "host-income": {
        label: "Child or Grandchild's Proof of Income",
        whyNeeded: "Your host must meet the super visa minimum income.",
        hint: "Upload proof your child or grandchild meets the income requirement.",
        provideIntro: "From your child or grandchild in Canada, such as:",
        provideItems: [
            "Their latest notice of assessment (tax return)",
            "Recent pay slips or an employment letter",
        ],
    },

    // ---- Study permit -------------------------------------------------------------
    "letter-of-acceptance": {
        label: "Letter of Acceptance",
        whyNeeded:
            "Proves you're enrolled at a designated learning institution (DLI).",
        hint: "Upload the letter of acceptance from your school.",
        provideIntro:
            "An official letter from your designated learning institution:",
        provideItems: [
            "Your letter of acceptance",
            "An updated letter, if your program dates changed",
        ],
    },
    "pal-tal": {
        label: "Provincial or Territorial Attestation Letter",
        whyNeeded:
            "Most post-secondary students need a PAL or TAL from the province.",
        hint: "Upload your PAL/TAL from your school or province, if you need one.",
        provideIntro: "Your attestation letter:",
        provideItems: ["The PAL or TAL issued for your program"],
    },
    "tuition-payment": {
        label: "Proof of Tuition & Living Funds",
        whyNeeded: "IRCC checks you can pay tuition plus living expenses.",
        hint: "Upload proof of tuition paid and funds for living costs.",
        provideIntro: "Documents such as:",
        provideItems: [
            "Tuition payment receipts",
            "A Guaranteed Investment Certificate (GIC)",
            "Scholarship letters",
        ],
    },
    "statement-of-purpose": {
        label: "Statement of Purpose",
        whyNeeded:
            "Explains your study plan and intent to IRCC in your own words.",
        hint: "Upload your statement explaining your study plans.",
        provideIntro: "A short letter in your own words, covering:",
        provideItems: [
            "Why you chose this program and school",
            "How it fits your career goals",
            "Your plans after you finish your studies",
        ],
    },
    transcripts: {
        label: "Academic Transcripts",
        whyNeeded: "Shows your education so far.",
        hint: "Upload your diplomas, degrees and transcripts.",
        provideIntro: "From your previous schools:",
        provideItems: ["Diplomas or degrees", "Transcripts or mark sheets"],
    },
    caq: {
        label: "Quebec Acceptance Certificate (CAQ)",
        whyNeeded: "Required if you'll study in Quebec.",
        hint: "Upload your CAQ, if you'll study in Quebec.",
        provideIntro: "From the Quebec government:",
        provideItems: ["Your Certificat d'acceptation du Québec"],
    },

    // ---- Work permits -------------------------------------------------------------
    "job-offer": {
        label: "Job Offer & Employment Contract",
        whyNeeded: "Shows the job you'll do in Canada.",
        hint: "Upload your job offer or signed contract.",
        provideIntro: "From your employer, showing:",
        provideItems: [
            "Job duties and location",
            "Salary and hours",
            "Start date and duration",
        ],
    },
    lmia: {
        label: "LMIA or Offer of Employment Number",
        whyNeeded:
            "Most employer-specific work permits need an LMIA or an LMIA-exempt offer number.",
        hint: "Upload the positive LMIA or your offer of employment number.",
        provideIntro: "From your employer:",
        provideItems: [
            "A copy of the positive Labour Market Impact Assessment",
            "Or the offer of employment number from the employer portal",
        ],
    },
    resume: {
        label: "Resume / CV",
        whyNeeded: "Shows your experience and skills for the job.",
        hint: "Upload your current resume.",
        provideIntro: "Your resume, with:",
        provideItems: ["Every job, with dates", "Education and training"],
    },
    "work-reference-letters": {
        label: "Work Reference Letters",
        whyNeeded: "Proves the work experience you've listed.",
        hint: "Upload reference letters from your employers.",
        provideIntro: "Signed letters on company letterhead with:",
        provideItems: [
            "Your exact job title and main duties",
            "Dates, hours per week and salary",
        ],
    },
    qualifications: {
        label: "Professional Certificates",
        whyNeeded: "Proves you're qualified for the job.",
        hint: "Upload trade certificates, licences or degrees, if the job needs them.",
        provideIntro: "Documents such as:",
        provideItems: ["Trade certificates or licences", "University degrees"],
    },
    "completion-letter": {
        label: "Program Completion Letter",
        whyNeeded:
            "Proves you finished an eligible program, for a post-graduation work permit.",
        hint: "Upload the letter from your school confirming you completed your program.",
        provideIntro: "From your school:",
        provideItems: [
            "A letter confirming you completed your program, with the date",
        ],
    },

    // ---- Permanent residence ------------------------------------------------------
    "language-test": {
        label: "Language Test Results",
        whyNeeded: "IRCC needs proof of your English or French ability.",
        hint: "Upload your English or French language test results.",
        provideIntro: "Official test results, such as:",
        provideItems: ["IELTS, CELPIP or PTE Core", "TEF or TCF"],
    },
    eca: {
        label: "Educational Credential Assessment (ECA)",
        whyNeeded:
            "Shows your foreign education is equivalent to Canadian standards.",
        hint: "Upload your ECA report.",
        provideIntro: "From a designated organization (e.g. WES):",
        provideItems: ["Your ECA report"],
    },
    "settlement-funds": {
        label: "Proof of Settlement Funds",
        whyNeeded:
            "Shows you can support yourself and your family when you arrive.",
        hint: "Upload official bank letters showing your available savings.",
        provideIntro: "Official letters from your bank showing:",
        provideItems: [
            "Your available, unencumbered savings",
            "Average balance for the last 6 months",
        ],
    },
    "provincial-nomination": {
        label: "Provincial Nomination Certificate",
        whyNeeded: "Proves a province or territory nominated you.",
        hint: "Upload your nomination certificate from the province.",
        provideIntro: "From the province or territory:",
        provideItems: ["Your nomination certificate or letter"],
    },
    "relationship-proof": {
        label: "Proof of Relationship",
        whyNeeded: "Shows your relationship with your sponsor is genuine.",
        hint: "Upload documents that show your relationship over time.",
        provideIntro: "Documents such as:",
        provideItems: [
            "Joint bank accounts or a shared lease",
            "Photos together over time",
            "Communication history and wedding records",
        ],
    },
    "sponsor-status": {
        label: "Sponsor's Status in Canada",
        whyNeeded:
            "Your sponsor must be a Canadian citizen or permanent resident.",
        hint: "Upload proof of your sponsor's status in Canada.",
        provideIntro: "From your sponsor:",
        provideItems: [
            "Their Canadian passport or citizenship certificate",
            "Or their PR card",
        ],
    },

    // ---- Citizenship --------------------------------------------------------------
    "physical-presence": {
        label: "Physical Presence Calculation",
        whyNeeded:
            "Proves you lived in Canada for at least 1,095 days in the last 5 years.",
        hint: "Upload the printout from the online Physical Presence Calculator.",
        provideIntro: "One of:",
        provideItems: [
            "The Physical Presence Calculator printout",
            "Form CIT 0407",
        ],
    },
    "pr-proof": {
        label: "Proof of Permanent Residence",
        whyNeeded: "Shows when you became a permanent resident.",
        hint: "Upload your COPR or record of landing, and your PR card.",
        provideIntro: "Copies of:",
        provideItems: [
            "Your COPR (IMM 5292 / IMM 5688) or record of landing (IMM 1000)",
            "Both sides of your PR card",
        ],
    },
    "personal-id": {
        label: "Two Pieces of Personal ID",
        whyNeeded: "IRCC confirms your identity with two government IDs.",
        hint: "Upload two government-issued IDs, at least one with your photo.",
        provideIntro: "Two of:",
        provideItems: ["Driver's licence", "Provincial health card", "PR card"],
    },
    "fee-receipt": {
        label: "Fee Payment Receipt",
        whyNeeded: "Proves the application fee is paid.",
        hint: "Upload the official receipt for your application fee.",
        provideIntro: "Your official IRCC payment receipt.",
        provideItems: [],
    },
    "name-change": {
        label: "Name Change Documents",
        whyNeeded: "Needed if your name differs from your other documents.",
        hint: "Upload legal name change or marriage certificates, if your name changed.",
        provideIntro: "Documents such as:",
        provideItems: [
            "A legal name change certificate",
            "A marriage certificate",
        ],
    },
};

const CORE = [
    "passport",
    "digital-photo",
    "identity-documents",
    "proof-of-funds",
    { id: "police-certificate", optional: true },
    { id: "medical-exam", optional: true },
];

// Permanent residence: police certificates and medicals are always needed.
const PERMANENT_CORE = [
    "passport",
    "digital-photo",
    "identity-documents",
    "police-certificate",
    "medical-exam",
];

export const CHECKLIST_BY_VISA = {
    visitor_visa: [
        ...CORE,
        "travel-itinerary",
        "home-ties",
        { id: "invitation-letter", optional: true },
    ],
    super_visa: [
        ...CORE,
        "invitation-letter",
        "medical-insurance",
        "host-income",
        "home-ties",
    ],
    study_permit: [
        ...CORE,
        "letter-of-acceptance",
        "tuition-payment",
        "statement-of-purpose",
        "transcripts",
        { id: "pal-tal", optional: true },
        { id: "caq", optional: true },
    ],
    work_permit: [
        ...CORE,
        "job-offer",
        "resume",
        "work-reference-letters",
        { id: "lmia", optional: true },
        { id: "qualifications", optional: true },
    ],
    post_graduation_work_permit: [...CORE, "completion-letter", "transcripts"],
    express_entry: [
        ...PERMANENT_CORE,
        "language-test",
        "eca",
        "work-reference-letters",
        {
            id: "settlement-funds",
            optional: true,
            hint: "Upload bank letters showing your savings (not needed with a valid job offer or if you're working in Canada).",
        },
    ],
    provincial_nominee: [
        ...PERMANENT_CORE,
        "provincial-nomination",
        "language-test",
        "eca",
        "work-reference-letters",
        { id: "settlement-funds", optional: true },
    ],
    family_sponsorship: [
        ...PERMANENT_CORE,
        "relationship-proof",
        "sponsor-status",
    ],
    // Adult grant of citizenship.
    citizenship: [
        "physical-presence",
        {
            id: "passport",
            hint: "Upload every page of every passport you held in the last 5 years.",
            provideIntro: "Clear colour copies of:",
            provideItems: [
                "All pages of every passport or travel document you held in the last 5 years",
                "Both valid and expired ones",
            ],
        },
        "pr-proof",
        {
            id: "language-test",
            whyNeeded:
                "Applicants aged 18 to 54 must show English or French at CLB/NCLC 4 or higher.",
            provideIntro: "One of:",
            provideItems: [
                "Approved test results (IELTS, CELPIP, TEF…)",
                "A diploma or transcript from an English or French program",
                "Proof of a government-funded language course (CLB/NCLC 4+)",
            ],
        },
        "personal-id",
        {
            id: "digital-photo",
            label: "Citizenship Photos",
            hint: "Upload two identical photos that meet IRCC's citizenship photo specifications.",
        },
        "fee-receipt",
        {
            id: "police-certificate",
            optional: true,
            hint: "Only if you spent 183+ days in a row in another country in the 4 years before applying.",
        },
        { id: "name-change", optional: true },
    ],
};

// Before staff choose a visa type: the documents almost everyone needs.
const DEFAULT_CHECKLIST = CORE;

// The items for one visa type: [{ id, label, whyNeeded, hint, provideIntro, provideItems, optional }].
export function checklistFor(visaType) {
    const entries = CHECKLIST_BY_VISA[visaType] ?? DEFAULT_CHECKLIST;
    return entries.map((entry) => {
        const {
            id,
            optional = false,
            ...changes
        } = typeof entry === "string" ? { id: entry } : entry;
        return { id, ...DOCUMENTS[id], ...changes, optional };
    });
}

// One document by id, with its general details (no visa-specific changes), or undefined.
export const findChecklistItem = (id) =>
    DOCUMENTS[id] ? { id, ...DOCUMENTS[id] } : undefined;

// Every document, for lookups by id (labels in staff pages, memo "about" options).
export const CHECKLIST_ITEMS = Object.keys(DOCUMENTS).map(findChecklistItem);
