// Session refresh for src/proxy.js: keeps the Supabase sign-in cookies fresh on every request
// and returns the signed-in user (or null) along with the response to send.
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_URL,
    assertSupabaseConfigured,
} from "./config";

export async function updateSession(request) {
    assertSupabaseConfigured();
    let response = NextResponse.next({ request });

    const supabase = createServerClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet, headers) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value),
                    );
                    response = NextResponse.next({ request });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options),
                    );
                    Object.entries(headers ?? {}).forEach(([key, value]) =>
                        response.headers.set(key, value),
                    );
                },
            },
        },
    );

    // Don't run code between createServerClient and getClaims: it refreshes the session.
    const { data } = await supabase.auth.getClaims();
    return { response, user: data?.claims ?? null };
}
