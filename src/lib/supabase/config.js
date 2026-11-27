// Supabase project settings, read from .env.local (see .env.local.example and README).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_PUBLISHABLE_KEY =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function assertSupabaseConfigured() {
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
        throw new Error(
            "Supabase isn't set up yet: copy .env.local.example to .env.local, fill in your project's URL and keys, then restart `npm run dev`.",
        );
    }
}
