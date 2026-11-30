// Where the links in FlowOui's emails land (sign-up confirmation, invite, password reset).
// Signs the user in from the link, then sends them on to `next`.
//   ?token_hash=...&type=invite|signup|email|recovery   (email templates set up as in the README)
//   ?code=...                                            (Supabase's default templates)
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ROUTES } from "@/lib/routes";
import { safeNext } from "@/lib/safe-next";

// Where each email type goes if the link doesn't say.
const DEFAULT_NEXT = {
    invite: ROUTES.acceptInvite,
    recovery: ROUTES.resetPassword,
};

export async function GET(request) {
    const { searchParams, origin } = new URL(request.url);
    const tokenHash = searchParams.get("token_hash");
    const type = searchParams.get("type");
    const code = searchParams.get("code");
    const next = safeNext(
        searchParams.get("next"),
        DEFAULT_NEXT[type] ?? ROUTES.client.overview,
    );

    const supabase = await getSupabaseServerClient();
    let error;
    if (tokenHash && type) {
        ({ error } = await supabase.auth.verifyOtp({
            type,
            token_hash: tokenHash,
        }));
    } else if (code) {
        ({ error } = await supabase.auth.exchangeCodeForSession(code));
    } else {
        error = new Error("The link is missing its sign-in code.");
    }

    if (error) {
        console.error("Email link sign-in failed", error.message);
        const failed = new URL(ROUTES.signIn, origin);
        failed.searchParams.set("notice", "link-expired");
        return NextResponse.redirect(failed);
    }
    return NextResponse.redirect(new URL(next, origin));
}
