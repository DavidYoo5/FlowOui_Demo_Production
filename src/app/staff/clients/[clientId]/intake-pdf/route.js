// GET /staff/clients/<id>/intake-pdf: just the Client Intake Form (CIF), the same file that's in the
// case package. Staff only.
import { buildCifPdf, loadCase, packageBaseName } from "@/lib/case-package";
import { downloadHeaders } from "@/lib/download";
import { getSession } from "@/lib/session";

export async function GET(_request, { params }) {
    const { clientId } = await params;
    const { supabase, profile } = await getSession();
    if (profile?.role !== "staff")
        return new Response("Only staff can download intakes.", {
            status: 403,
        });

    const caseData = await loadCase(supabase, clientId);
    if (!caseData) return new Response("No such client.", { status: 404 });

    const bytes = await buildCifPdf(caseData, {
        preparedBy: profile.full_name,
    });
    return new Response(bytes, {
        headers: downloadHeaders(
            `${packageBaseName(caseData.client)} - Client Intake Form (CIF).pdf`,
            "application/pdf",
        ),
    });
}
