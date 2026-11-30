"use client";

import { useActionState } from "react";
import { approveForPackaging } from "@/app/staff/actions";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { SubmitButton } from "@/components/ui/SubmitButton";
import "./CaseForm.css";

// The RCIC sign-off on a client's page (BEM block: .rcic-approval), shown at "RCIC review" and
// "Ready for packaging" (lib/client-stage.js).
//   clientId    the client
//   ready       true once an RCIC approved and nothing changed since
//   canApprove  the signed-in staff member's role is RCIC
//   approval    "Approved by Jane Doe on Nov 26, 2026", when ready
export function RcicApproval({ clientId, ready, canApprove, approval }) {
    const [result, formAction] = useActionState(approveForPackaging, null);

    if (ready)
        return (
            <p className="case-form__hint">
                {approval}. Download the case package from the Documents card
                below. If anything changes (a new upload or a document sent
                back), the file comes back here for an RCIC to approve again.
            </p>
        );

    return (
        <div className="rcic-approval">
            <p className="case-form__hint">
                The intake is reviewed and every required document is approved.
                An RCIC checks the whole file before it&apos;s packaged.
            </p>
            {canApprove ? (
                <CustomForm action={formAction} className="rcic-approval__form">
                    <input type="hidden" name="clientId" value={clientId} />
                    <SubmitButton pendingLabel="Approving…">
                        Approve for packaging
                    </SubmitButton>
                </CustomForm>
            ) : (
                <p className="case-form__hint">
                    Only staff with the RCIC role can approve. Staff choose
                    their role on My Profile.
                </p>
            )}
            <FormMessage variant={result?.ok ? "success" : "error"}>
                {result?.message}
            </FormMessage>
        </div>
    );
}
