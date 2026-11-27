import { MailPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ROUTES } from "@/lib/routes";

// "Invite a client" (primary blue, envelope icon), top right of staff pages. One component so the
// Overview and All clients pages always show the same button.
export function InviteClientButton() {
    return (
        <Button href={ROUTES.staff.invitations}>
            <MailPlus aria-hidden />
            Invite a client
        </Button>
    );
}
