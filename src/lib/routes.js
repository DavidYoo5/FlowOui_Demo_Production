// Every app URL in one place. Use these instead of typing paths as strings.
export const ROUTES = {
    signIn: "/auth/sign-in",
    signUp: "/auth/sign-up",
    forgotPassword: "/auth/forgot-password",
    resetPassword: "/auth/reset-password",
    acceptInvite: "/auth/accept-invite",
    confirm: "/auth/confirm",
    client: {
        overview: "/client",
        intake: "/client/intake",
        intakeReview: "/client/intake/review",
        checklist: "/client/checklist",
        updates: "/client/updates",
        profile: "/client/profile",
    },
    staff: {
        overview: "/staff",
        clients: "/staff/clients",
        client: (clientId) => `/staff/clients/${clientId}`,
        casePackage: (clientId) => `/staff/clients/${clientId}/package`,
        intakePdf: (clientId) => `/staff/clients/${clientId}/intake-pdf`,
        updates: "/staff/updates",
        review: "/staff/review",
        reviewIntake: (clientId) => `/staff/review/intake/${clientId}`,
        reviewDocument: (documentId) => `/staff/review/document/${documentId}`,
        invitations: "/staff/invitations",
        profile: "/staff/profile",
    },
};

// Is `href` the current page? Section roots ("/client") only match exactly,
// so Overview isn't highlighted on every client page. Deeper links also match
// their sub-pages ("/client/intake/edit" highlights My Intake).
export function isActiveRoute(pathname, href) {
    const isSectionRoot = href.split("/").filter(Boolean).length === 1;
    if (isSectionRoot) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
}
