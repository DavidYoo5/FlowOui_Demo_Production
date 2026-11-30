// Supabase client for server components, server actions and route handlers.
// Acts as the signed-in user (row level security applies). Create one per request.
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_URL,
    assertSupabaseConfigured,
} from "./config";

export async function getSupabaseServerClient() {
    const cookieStore = await cookies(); // first, so pages using this render per request
    assertSupabaseConfigured();
    return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        cookies: {
            getAll() {
                return cookieStore.getAll();
            },
            setAll(cookiesToSet) {
                try {
                    cookiesToSet.forEach(({ name, value, options }) =>
                        cookieStore.set(name, value, options),
                    );
                } catch {
                    // Server components can't set cookies; the proxy refreshes the session instead.
                }
            },
        },
    });
}
