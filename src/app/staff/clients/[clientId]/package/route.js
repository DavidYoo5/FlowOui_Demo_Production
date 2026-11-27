// GET /staff/clients/<id>/package: the client's case package as a zip (intake PDF with the case
// summary, plus every approved document). Staff only.
import { buildCasePackage, loadCase } from "@/lib/case-package";
import { downloadHeaders } from "@/lib/download";
import { getSession } from "@/lib/session";

export async function GET(_request, { params }) {
    const { clientId } = await params;
    const { supabase, profile } = await getSession();
    if (profile?.role !== "staff")
        return new Response("Only staff can download case packages.", {
            status: 403,
        });

    const caseData = await loadCase(supabase, clientId);
    if (!caseData) return new Response("No such client.", { status: 404 });

    const { bytes, fileName, missing } = await buildCasePackage(
        supabase,
        caseData,
        {
            preparedBy: profile.full_name,
        },
    );
    if (missing.length)
        console.error("Case package: couldn't read", missing.join(", "));
    return new Response(bytes, {
        headers: downloadHeaders(fileName, "application/zip"),
    });
}
