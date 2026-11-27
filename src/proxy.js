// Runs before every page: refreshes the Supabase session cookies, and sends signed-out
// visitors to /client or /staff to the sign-in page. Which side (client or staff) a user
// may see is checked by app/client/layout.js and app/staff/layout.js.
import { NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const SIGNED_IN_AREAS = ["/client", "/staff"];
const SIGN_IN = "/auth/sign-in";

export async function proxy(request) {
    const { response, user } = await updateSession(request);

    const { pathname } = request.nextUrl;
    const protectedArea = SIGNED_IN_AREAS.some(
        (area) => pathname === area || pathname.startsWith(`${area}/`),
    );
    if (protectedArea && !user) {
        const url = new URL(SIGN_IN, request.url);
        url.searchParams.set("next", pathname);
        return NextResponse.redirect(url);
    }
    return response;
}

export const config = {
    // Everything except static files and images.
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};
