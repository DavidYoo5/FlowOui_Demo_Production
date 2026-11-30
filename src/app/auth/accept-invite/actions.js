"use server";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/session";

// The invited client finished setting up their account: mark their invitation accepted so
// staff see it on the Invitations page. Only ever touches the signed-in user's own invitation.
export async function markInvitationAccepted() {
    const { user } = await getSession();
    if (!user?.email)
        return { error: "Your session has ended. Sign in again." };

    const { error } = await getSupabaseAdminClient()
        .from("invitations")
        .update({ status: "accepted", accepted_at: new Date().toISOString() })
        .eq("email", user.email.toLowerCase())
        .eq("status", "pending");
    if (error) {
        console.error("Marking invitation accepted failed", error);
        return { error: "We couldn't update your invitation." };
    }
    return {};
}
