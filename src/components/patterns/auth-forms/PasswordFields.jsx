import { FormField } from "@/components/patterns/custom-form/FormField";
import { Input } from "@/components/ui/Input";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth";

// "Password" + "Confirm password" for forms that set a new password (sign-up, reset, accept-invite,
// profile). Read them with formData.get("password") / formData.get("confirmPassword").
export function PasswordFields({ error, label = "Password" }) {
    return (
        <>
            <FormField id="password" label={label}>
                <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength={PASSWORD_MIN_LENGTH}
                    placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
                    required
                    aria-invalid={!!error}
                />
            </FormField>
            <FormField
                id="confirmPassword"
                label="Confirm password"
                error={error}
            >
                <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    aria-invalid={!!error}
                    aria-describedby={
                        error ? "confirmPassword-error" : undefined
                    }
                />
            </FormField>
        </>
    );
}
