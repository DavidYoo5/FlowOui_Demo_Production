"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { PasswordFields } from "@/components/patterns/auth-forms/PasswordFields";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { TextLink } from "@/components/ui/TextLink";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { COUNTRIES } from "@/data/countries";
import { STAFF_ROLES } from "@/lib/staff-roles";
import { updateLoadedProfile } from "@/data/client-data";
import { changeEmail, changePassword, passwordProblem } from "@/lib/auth";
import {
    AVATAR_ACCEPT,
    removeAvatar,
    uploadAvatar,
    validateAvatarFile,
} from "@/lib/avatar";
import { ROUTES } from "@/lib/routes";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import "./ProfileForm.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "My Profile" page body for clients and staff (BEM block: .profile-form): picture, contact
// details and password, each in its own card that saves on its own. `profile` is the profiles row.
// Email can't be changed here (it's the sign-in); visa type and due date are set by staff.
export function ProfileForm({ profile, children }) {
    return (
        <div className="profile-form">
            <PictureCard profile={profile} />
            <DetailsCard profile={profile} />
            {children}
            {profile.role === "client" && (
                <NotificationsCard profile={profile} />
            )}
            <PasswordCard />
        </div>
    );
}

// Upload, replace or remove the profile picture. Saves as soon as a file is chosen.
function PictureCard({ profile }) {
    const router = useRouter();
    const inputRef = useRef(null);
    const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
    const [busy, setBusy] = useState("");
    const [message, setMessage] = useState(null);

    async function finish(result, nextUrl, successText) {
        setBusy("");
        if (result.error) {
            setMessage({ variant: "error", text: result.error });
            return;
        }
        setAvatarUrl(nextUrl);
        updateLoadedProfile({ avatar_url: nextUrl });
        setMessage({ variant: "success", text: successText });
        router.refresh();
    }

    async function handleFile(event) {
        const file = event.target.files?.[0];
        event.target.value = ""; // choosing the same file again still triggers a change
        if (!file) return;
        const problem = validateAvatarFile(file);
        if (problem) {
            setMessage({ variant: "error", text: problem });
            return;
        }
        setMessage(null);
        setBusy("upload");
        const result = await uploadAvatar(profile.id, file);
        await finish(result, result.avatarUrl, "Your picture is saved.");
    }

    async function handleRemove() {
        setMessage(null);
        setBusy("remove");
        await finish(
            await removeAvatar(profile.id),
            "",
            "Your picture is removed.",
        );
    }

    return (
        <CustomCard title="Profile picture">
            <div className="profile-form__picture">
                <Avatar src={avatarUrl} name={profile.full_name} size="lg" />
                <div className="profile-form__picture-text">
                    <p className="profile-form__hint profile-form__hint--flush">
                        JPG, PNG or WebP, up to 2 MB. A square photo works best.
                    </p>
                    <div className="profile-form__picture-actions">
                        <input
                            ref={inputRef}
                            id="avatar"
                            type="file"
                            accept={AVATAR_ACCEPT}
                            onChange={handleFile}
                            className="visually-hidden"
                            tabIndex={-1}
                        />
                        <Button
                            variant="secondary"
                            onClick={() => inputRef.current?.click()}
                            disabled={!!busy}
                        >
                            <Camera aria-hidden />
                            {busy === "upload"
                                ? "Uploading…"
                                : avatarUrl
                                  ? "Change picture"
                                  : "Upload picture"}
                        </Button>
                        {avatarUrl && (
                            <TextLink
                                size="sm"
                                variant="danger"
                                onClick={handleRemove}
                                disabled={!!busy}
                            >
                                {busy === "remove" ? "Removing…" : "Remove"}
                            </TextLink>
                        )}
                    </div>
                </div>
            </div>
            <FormMessage variant={message?.variant}>
                {message?.text}
            </FormMessage>
        </CustomCard>
    );
}

// Clients choose whether we email them about updates and new memos. Saves as soon as it changes.
function NotificationsCard({ profile }) {
    const [enabled, setEnabled] = useState(
        profile.email_notifications !== false,
    );
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    async function handleChange(event) {
        const next = event.target.checked;
        setEnabled(next);
        setSaving(true);
        setMessage(null);
        const { error } = await getSupabaseBrowserClient()
            .from("profiles")
            .update({ email_notifications: next })
            .eq("id", profile.id);
        setSaving(false);
        if (error) {
            setEnabled(!next);
            setMessage({
                variant: "error",
                text: "We couldn't save that. Try again.",
            });
            return;
        }
        updateLoadedProfile({ email_notifications: next });
        setMessage({
            variant: "success",
            text: next
                ? "We'll email you when there's something new."
                : "Emails are off. You'll still see everything in Updates & Memo.",
        });
    }

    return (
        <CustomCard title="Email notifications">
            <label
                htmlFor="emailNotifications"
                className="profile-form__toggle"
            >
                <Checkbox
                    id="emailNotifications"
                    checked={enabled}
                    onChange={handleChange}
                    disabled={saving}
                />
                <span>
                    <span className="profile-form__toggle-label">
                        Email me about updates
                    </span>
                    <span className="profile-form__hint profile-form__hint--flush">
                        New memos and replies from your case team, document
                        reviews, and when your application moves to the next
                        step.
                    </span>
                </span>
            </label>
            <FormMessage variant={message?.variant}>
                {message?.text}
            </FormMessage>
        </CustomCard>
    );
}

function DetailsCard({ profile }) {
    const router = useRouter();
    const [errors, setErrors] = useState({});
    const [saved, setSaved] = useState(false);
    // The new email we sent a confirmation link to, while it waits to be confirmed.
    const [emailSentTo, setEmailSentTo] = useState("");
    // What's in the email box, to show the "we'll email a link" note only when it changed.
    const [emailDraft, setEmailDraft] = useState(profile.email);
    const emailEdited =
        emailDraft.trim().toLowerCase() !== profile.email.toLowerCase();
    const isStaff = profile.role === "staff";

    async function handleSave(formData) {
        const changes = {
            full_name: String(formData.get("fullName") ?? "").trim(),
            phone: String(formData.get("phone") ?? "").trim(),
            country: String(formData.get("country") ?? ""),
            city: String(formData.get("city") ?? "").trim(),
            // (Staff role isn't saved here: it's set by an administrator, see the Role field.)
        };
        const email = String(formData.get("email") ?? "").trim();
        setSaved(false);
        if (!changes.full_name) {
            setErrors({ fullName: "Enter your full name." });
            return;
        }
        if (!EMAIL_PATTERN.test(email)) {
            setErrors({ email: "Enter a valid email address." });
            return;
        }
        setErrors({});
        const { error } = await getSupabaseBrowserClient()
            .from("profiles")
            .update(changes)
            .eq("id", profile.id);
        if (error) {
            console.error("Saving profile failed", error);
            setErrors({
                form: "We couldn't save your details. Check your connection and try again.",
            });
            return;
        }
        updateLoadedProfile(changes); // client pages show the new name straight away

        // A new email isn't saved here: Supabase emails a link to confirm it first. Asking again
        // for the address we already sent a link to would just send another email.
        if (email.toLowerCase() !== profile.email.toLowerCase()) {
            if (email.toLowerCase() !== emailSentTo.toLowerCase()) {
                const result = await changeEmail(
                    email,
                    ROUTES[profile.role]?.profile ?? ROUTES.client.profile,
                );
                if (result.error) {
                    setErrors({ email: result.error });
                    setSaved(true); // the other details did save
                    router.refresh();
                    return;
                }
            }
            setEmailSentTo(email);
        } else {
            setEmailSentTo("");
        }
        setSaved(true);
        router.refresh();
    }

    return (
        <CustomCard title="Personal details">
            <CustomForm action={handleSave} className="profile-form__form">
                <FormMessage variant="error">{errors.form}</FormMessage>
                <FormMessage variant="success">
                    {saved &&
                        (emailSentTo && !errors.email
                            ? // Supabase's "Secure email change" is on: both addresses get a link.
                              `Your details are saved. To finish changing your email, open the links we sent to ${emailSentTo} and to ${profile.email}. Until then, keep signing in with ${profile.email}.`
                            : "Your details are saved.")}
                </FormMessage>
                <div className="profile-form__grid">
                    <FormField
                        id="fullName"
                        label="Full name"
                        error={errors.fullName}
                    >
                        <Input
                            id="fullName"
                            name="fullName"
                            autoComplete="name"
                            defaultValue={profile.full_name}
                            required
                            aria-invalid={!!errors.fullName}
                        />
                    </FormField>
                    <FormField id="email" label="Email" error={errors.email}>
                        <Input
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            defaultValue={profile.email}
                            onChange={(event) =>
                                setEmailDraft(event.target.value)
                            }
                            required
                            aria-invalid={!!errors.email}
                            aria-describedby={
                                emailEdited ? "email-hint" : undefined
                            }
                        />
                        {/* Only once they type a different email */}
                        {emailEdited && (
                            <p id="email-hint" className="profile-form__hint">
                                We&apos;ll email a link to the new address to
                                confirm it.
                            </p>
                        )}
                    </FormField>
                    <FormField id="phone" label="Phone">
                        <Input
                            id="phone"
                            name="phone"
                            type="tel"
                            defaultValue={profile.phone}
                            placeholder="6045550100"
                        />
                    </FormField>
                    <FormField id="country" label="Country of residence">
                        <Select
                            id="country"
                            name="country"
                            defaultValue={profile.country}
                        >
                            <option value="">Choose a country</option>
                            {COUNTRIES.map((country) => (
                                <option key={country} value={country}>
                                    {country}
                                </option>
                            ))}
                        </Select>
                    </FormField>
                    <FormField id="city" label="City">
                        <Input
                            id="city"
                            name="city"
                            autoComplete="address-level2"
                            defaultValue={profile.city}
                        />
                    </FormField>
                    {/* Staff role (Admin or RCIC): shown, not editable. Only an RCIC can approve
                        files for packaging, so staff can't give themselves the role; it's set
                        in Supabase (profiles.job_title). */}
                    {isStaff && (
                        <FormField id="jobTitle" label="Role">
                            <Input
                                id="jobTitle"
                                value={
                                    STAFF_ROLES.find(
                                        (role) =>
                                            role.value === profile.job_title,
                                    )?.label ?? "Not set yet"
                                }
                                readOnly
                                disabled
                                aria-describedby="jobTitle-note"
                            />
                            <p
                                id="jobTitle-note"
                                className="profile-form__hint"
                            >
                                Your role is set by your administrator.
                            </p>
                        </FormField>
                    )}
                </div>
                <div className="profile-form__actions">
                    <SubmitButton wide pendingLabel="Saving…">
                        Save details
                    </SubmitButton>
                </div>
            </CustomForm>
        </CustomCard>
    );
}

function PasswordCard() {
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [saved, setSaved] = useState(false);
    // A new key empties the fields after a successful change.
    const [formKey, setFormKey] = useState(0);

    async function handleChange(formData) {
        const password = String(formData.get("password") ?? "");
        const problem = passwordProblem(
            password,
            String(formData.get("confirmPassword") ?? ""),
        );
        setSaved(false);
        setFormError("");
        setError(problem);
        if (problem) return;
        const result = await changePassword(password);
        if (result.error) {
            setFormError(result.error);
            return;
        }
        setSaved(true);
        setFormKey((key) => key + 1);
    }

    return (
        <CustomCard title="Password">
            <CustomForm
                key={formKey}
                action={handleChange}
                className="profile-form__form"
            >
                <FormMessage variant="error">{formError}</FormMessage>
                <FormMessage variant="success">
                    {saved && "Your password is changed."}
                </FormMessage>
                <div className="profile-form__grid">
                    <PasswordFields label="New password" error={error} />
                </div>
                <div className="profile-form__actions">
                    <SubmitButton
                        variant="secondary"
                        wide
                        pendingLabel="Changing…"
                    >
                        Change password
                    </SubmitButton>
                </div>
            </CustomForm>
        </CustomCard>
    );
}
