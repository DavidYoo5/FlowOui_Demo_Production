// Supabase client for the browser ("use client" components). One shared instance.
// The session lives in cookies, so server components and the proxy see the same sign-in.
import { createBrowserClient } from "@supabase/ssr";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_URL,
    assertSupabaseConfigured,
} from "./config";

let client;

export function getSupabaseBrowserClient() {
    if (!client) {
        assertSupabaseConfigured();
        client = createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    }
    return client;
}
