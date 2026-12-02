"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { CustomCard } from "@/components/patterns/custom-card/CustomCard";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { Button } from "@/components/ui/Button";
import { resetDemoData } from "@/app/staff/profile/actions";
import "./DemoReset.css";

// "Demo" card on the demo staff account's My Profile page (BEM block: .demo-reset): puts Olivia and
// Noah back to the saved demo (lib/demo-reset.js). Asks first, because it can't be undone.
export function DemoReset() {
    const router = useRouter();
    const [confirming, setConfirming] = useState(false);
    const [result, setResult] = useState(null); // { ok, message }
    const [pending, startTransition] = useTransition();

    function reset() {
        startTransition(async () => {
            const outcome = await resetDemoData();
            setResult(outcome);
            setConfirming(false);
            if (outcome.ok) router.refresh();
        });
    }

    return (
        <CustomCard title="Demo">
            <p className="demo-reset__text">
                Put Olivia Kim and Noah Patel back to the saved demo: intake,
                uploads, AI checks, review notes, memos and updates. Times move
                forward, so everything looks as recent as when it was saved.
            </p>

            {result?.ok && (
                <FormMessage variant="success">
                    <strong>Demo reset</strong>
                    <span>Olivia and Noah are back to the saved demo.</span>
                </FormMessage>
            )}
            {result && !result.ok && (
                <FormMessage variant="error">{result.message}</FormMessage>
            )}

            {confirming ? (
                <div className="demo-reset__confirm" role="alert">
                    <p className="demo-reset__text">
                        <strong>Reset the demo?</strong> Anything changed since
                        it was saved will be lost.
                    </p>
                    <div className="demo-reset__actions">
                        <Button onClick={reset} disabled={pending}>
                            {pending ? "Resetting…" : "Yes, reset"}
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setConfirming(false)}
                            disabled={pending}
                        >
                            Cancel
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="demo-reset__actions">
                    <Button
                        variant="secondary"
                        onClick={() => {
                            setResult(null);
                            setConfirming(true);
                        }}
                    >
                        <RotateCcw aria-hidden />
                        Reset demo
                    </Button>
                </div>
            )}
        </CustomCard>
    );
}
