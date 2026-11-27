// Supabase client with the secret key: skips row level security and can send invites.
// SERVER ONLY. Never import this from a "use client" file. Always check the caller is staff first
// (requireStaff in lib/session.js) before using it.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, assertSupabaseConfigured } from "./config";

export function getSupabaseAdminClient() {
    assertSupabaseConfigured();
    const secretKey = process.env.SUPABASE_SECRET_KEY;
    if (!secretKey) {
        throw new Error(
            "SUPABASE_SECRET_KEY is missing from .env.local. Staff actions (invites, visa types) need it.",
        );
    }
    return createClient(SUPABASE_URL, secretKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
}
