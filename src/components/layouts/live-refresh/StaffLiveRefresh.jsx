"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

// Tables whose changes staff pages show: client uploads and replacements, intake answers and
// submissions, memos and replies, review notes, updates.
const TABLES = [
    "documents",
    "applications",
    "intake_answers",
    "memos",
    "memo_messages",
    "review_requests",
    "updates",
];

// Live updates on the staff side (renders nothing): when a client does something, Supabase tells
// the browser and the page quietly redraws with the new data (router.refresh keeps what's typed in
// forms). Changes arriving close together cause one redraw, and it waits while a dialog is open,
// so a request being written is never interrupted.
export function StaffLiveRefresh() {
    const router = useRouter();

    useEffect(() => {
        const supabase = getSupabaseBrowserClient();
        let timer;
        const redraw = () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                if (document.querySelector("dialog[open]")) return redraw();
                router.refresh();
            }, 1000);
        };
        const channel = supabase.channel("staff-live");
        for (const table of TABLES)
            channel.on(
                "postgres_changes",
                { event: "*", schema: "public", table },
                redraw,
            );
        channel.subscribe();
        return () => {
            clearTimeout(timer);
            supabase.removeChannel(channel);
        };
    }, [router]);

    return null;
}
