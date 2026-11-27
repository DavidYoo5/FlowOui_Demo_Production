// Who's signed in, for server components and server actions. Reads the Supabase session cookie.
import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ROUTES } from "@/lib/routes";

export const PROFILE_COLUMNS =
    "id, email, full_name, role, phone, country, city, avatar_url, job_title, assigned_to, email_notifications, visa_type, due_date, application_ref, activity_seen_at, created_at";

// { supabase, user, profile } for the signed-in user; user and profile are null when signed out.
export async function getSession() {
    const supabase = await getSupabaseServerClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { supabase, user: null, profile: null };
    const { data: profile, error } = await supabase
        .from("profiles")
        .select(PROFILE_COLUMNS)
        .eq("id", user.id)
        .maybeSingle();
    // A database problem (e.g. a column the app expects is missing) must not look like
    // "signed out", or the user is bounced back to sign-in with no explanation.
    if (error) {
        throw new Error(
            `Couldn't load your profile from Supabase: ${error.message}. If the app was just updated, run the newest SQL file in the supabase/ folder.`,
        );
    }
    return { supabase, user, profile };
}

// Where each role lands after signing in.
export const homeFor = (role) =>
    role === "staff" ? ROUTES.staff.overview : ROUTES.client.overview;

// For pages: sends signed-out users to sign-in and users of the other role to their own side.
export async function requireRole(role) {
    const session = await getSession();
    if (!session.user || !session.profile) redirect(ROUTES.signIn);
    if (session.profile.role !== role) redirect(homeFor(session.profile.role));
    return session;
}

// For server actions: throws instead of redirecting, so the form can show the message.
export async function requireStaffAction() {
    const session = await getSession();
    if (session.profile?.role !== "staff") {
        throw new Error(
            "Only staff can do this. Sign in with a staff account.",
        );
    }
    return session;
}
