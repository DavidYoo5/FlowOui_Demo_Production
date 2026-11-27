import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/routes";
import { getSession, homeFor } from "@/lib/session";

// The bare site address: signed-in users go to their side, everyone else to sign-in.
export default async function Home() {
    const { profile } = await getSession();
    redirect(profile ? homeFor(profile.role) : ROUTES.signIn);
}
