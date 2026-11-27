"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { markInvitationAccepted } from "@/app/auth/accept-invite/actions";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { PasswordFields } from "@/components/patterns/auth-forms/PasswordFields";
import { Input } from "@/components/ui/Input";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { changePassword, passwordProblem } from "@/lib/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ROUTES } from "@/lib/routes";
import { TextLink } from "@/components/ui/TextLink";

// The invite email's link signs the client in (app/auth/confirm), then this form lets them
// confirm their name and choose a password. `invitee` is { email, fullName } of the signed-in
// user, or null when the link didn't sign them in.
//
// Supabase's default invite email puts the sign-in tokens after a # in the URL instead, which the
// server can't see; in that case we read them here and sign in from the browser.
export function AcceptInviteForm({ invitee }) {
    const router = useRouter();
    const [linkState, setLinkState] = useState(invitee ? "ready" : "checking");
    const [errors, setErrors] = useState({});

    useEffect(() => {
        if (invitee) return;
        const params = new URLSearchParams(window.location.hash.slice(1));
        const access_token = params.get("access_token");
        const refresh_token = params.get("refresh_token");
        if (!access_token || !refresh_token) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the URL hash only works after mount
            setLinkState(params.get("error") ? "expired" : "missing");
            return;
        }
        getSupabaseBrowserClient()
            .auth.setSession({ access_token, refresh_token })
            .then(({ error }) => {
                if (error) {
                    setLinkState("expired");
                    return;
                }
                window.history.replaceState(null, "", window.location.pathname);
                router.refresh(); // the page re-renders with the signed-in invitee
            });
    }, [invitee, router]);

    async function handleAccept(formData) {
        const fullName = String(formData.get("fullName") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        const nextErrors = {
            fullName: fullName ? "" : "Enter your full name.",
            password: passwordProblem(
                password,
                String(formData.get("confirmPassword") ?? ""),
            ),
        };
        setErrors(nextErrors);
        if (nextErrors.fullName || nextErrors.password) return;

        const passwordResult = await changePassword(password);
        if (passwordResult.error) {
            setErrors({ form: passwordResult.error });
            return;
        }
        const supabase = getSupabaseBrowserClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();
        const { error: profileError } = await supabase
            .from("profiles")
            .update({ full_name: fullName })
            .eq("id", user.id);
        if (profileError) {
            setErrors({ form: "We couldn't save your name. Try again." });
            return;
        }
        await markInvitationAccepted();
        router.replace(ROUTES.client.overview);
        router.refresh();
    }

    if (linkState === "checking") {
        return <p role="status">Checking your invite link…</p>;
    }

    if (linkState !== "ready") {
        return (
            <>
                <FormMessage variant="error">
                    <strong>
                        {linkState === "expired"
                            ? "This invite link has expired or was already used"
                            : "Open this page from your invite email"}
                    </strong>
                    <span>
                        Ask your case team to send you a new invitation. If you
                        already set a password, sign in instead.
                    </span>
                </FormMessage>
                <p className="auth-layout__footer">
                    <TextLink href={ROUTES.signIn} size="sm">
                        Go to sign in
                    </TextLink>
                </p>
            </>
        );
    }

    return (
        <CustomForm action={handleAccept}>
            <FormMessage variant="error">{errors.form}</FormMessage>
            <FormField id="email" label="Email">
                <Input
                    id="email"
                    type="email"
                    value={invitee.email}
                    readOnly
                    disabled
                />
            </FormField>
            <FormField id="fullName" label="Full name" error={errors.fullName}>
                <Input
                    id="fullName"
                    name="fullName"
                    autoComplete="name"
                    defaultValue={invitee.fullName}
                    required
                    aria-invalid={!!errors.fullName}
                />
            </FormField>
            <PasswordFields error={errors.password} />
            <SubmitButton fullWidth pendingLabel="Setting up your account…">
                Accept invite
            </SubmitButton>
        </CustomForm>
    );
}
