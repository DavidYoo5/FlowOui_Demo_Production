"use server";

// The "Reset demo" button on the demo staff account's My Profile page (lib/demo-reset.js).

import { revalidatePath } from "next/cache";
import { DEMO_STAFF_ID, resetDemo } from "@/lib/demo-reset";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffAction } from "@/lib/session";

// Returns { ok: true } or { ok: false, message }.
export async function resetDemoData() {
    let session;
    try {
        session = await requireStaffAction();
    } catch (error) {
        return { ok: false, message: error.message };
    }
    // Only the demo staff account can reset the demo.
    if (session.user.id !== DEMO_STAFF_ID)
        return { ok: false, message: "Only the demo account can reset the demo." };

    try {
        await resetDemo(getSupabaseAdminClient());
    } catch (error) {
        console.error("Demo reset failed", error);
        return {
            ok: false,
            message: "The demo couldn't be reset. Try again.",
        };
    }
    revalidatePath("/", "layout"); // every page shows the reset data
    return { ok: true };
}
