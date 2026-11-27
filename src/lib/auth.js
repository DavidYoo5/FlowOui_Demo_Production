// Sign-in, sign-up and password changes from the browser, through Supabase Auth.
// Each function returns { error } with a message to show, or the data the page needs.
// Every new account is a client. Staff are made in the database (see supabase/schema.sql).

import { resetClientData } from "@/data/client-data";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ROUTES } from "@/lib/routes";

const supabase = () => getSupabaseBrowserClient();

// Turns Supabase's wording into what we want to show on the form.
function friendly(error) {
    const message = error?.message ?? "Something went wrong. Try again.";
    if (/invalid login credentials/i.test(message))
        return "Email or password is incorrect";
    if (/email not confirmed/i.test(message))
        return "Confirm your email first: open the link we sent you.";
    if (/already registered|already been registered/i.test(message))
        return "An account with this email already exists. Sign in instead.";
    if (/rate limit/i.test(message))
        return "Too many emails were sent. Wait a few minutes and try again.";
    return message;
}

// The link in our emails goes to /auth/confirm, which signs the user in and sends them on to `next`.
const confirmUrl = (next) =>
    `${window.location.origin}${ROUTES.confirm}?next=${encodeURIComponent(next)}`;

// { role } of the signed-in user, or { error }.
export async function signIn(email, password) {
    const { data, error } = await supabase().auth.signInWithPassword({
        email: String(email ?? "").trim(),
        password: String(password ?? ""),
    });
    if (error) return { error: friendly(error) };
    resetClientData();
    const { data: profile } = await supabase()
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();
    return { role: profile?.role ?? "client" };
}

// { needsConfirmation } (true: we emailed a link to finish signing up), or { error }.
export async function signUp({ fullName, email, password }) {
    const { data, error } = await supabase().auth.signUp({
        email: String(email ?? "").trim(),
        password,
        options: {
            data: { full_name: fullName },
            emailRedirectTo: confirmUrl(ROUTES.client.overview),
        },
    });
    if (error) return { error: friendly(error) };
    // Supabase hides "already registered" behind a user with no identities.
    if (data.user && data.user.identities?.length === 0) {
        return {
            error: "An account with this email already exists. Sign in instead.",
        };
    }
    resetClientData();
    return { needsConfirmation: !data.session };
}

export async function sendPasswordReset(email) {
    const { error } = await supabase().auth.resetPasswordForEmail(
        String(email ?? "").trim(),
        { redirectTo: confirmUrl(ROUTES.resetPassword) },
    );
    return error ? { error: friendly(error) } : {};
}

// For the signed-in user: reset-password, accept-invite and the profile page.
export async function changePassword(password) {
    const { error } = await supabase().auth.updateUser({ password });
    return error ? { error: friendly(error) } : {};
}

// For the signed-in user (profile page): Supabase emails a link to the new address, and the
// sign-in email changes once it's opened (/auth/confirm, then on to `next`). If "Secure email
// change" is on in Supabase, the current address gets a link to click too. The database copies the
// new email to profiles.email itself (on_auth_user_email_changed in supabase/schema.sql).
export async function changeEmail(email, next) {
    const { error } = await supabase().auth.updateUser(
        { email: String(email ?? "").trim() },
        { emailRedirectTo: confirmUrl(next) },
    );
    if (!error) return {};
    if (
        /already been registered|already registered|email_exists/i.test(
            error.message,
        )
    )
        return { error: "Another account already uses this email." };
    return { error: friendly(error) };
}

export async function signOut() {
    await supabase().auth.signOut();
    resetClientData();
}

// Password rules shown on every form that sets one. Returns the problem, or "" if it's fine.
export const PASSWORD_MIN_LENGTH = 8;
export function passwordProblem(password, confirmation) {
    if (!password || password.length < PASSWORD_MIN_LENGTH)
        return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    if (confirmation !== undefined && password !== confirmation)
        return "The passwords don't match.";
    return "";
}
