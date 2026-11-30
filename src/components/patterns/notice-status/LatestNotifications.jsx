"use client";

import { CustomList } from "@/components/patterns/data-list/CustomList";
import { Notice } from "@/components/patterns/notice-status/Notice";
import { UnreadDot } from "@/components/ui/UnreadDot";
import { getMemos, getUpdates, hasUnread } from "@/data/updates-data";
import { getFeed, lastMessage, timeAgo } from "@/lib/updates";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";

const LATEST_COUNT = 3;

// Feed item → Notice row. Unread rows are blue ("info"), read ones lime ("success").
function toNotice(item) {
    if (item.kind === "memo") {
        const { memo } = item;
        return {
            id: memo.id,
            title: `Memo: ${memo.subject}`,
            message: lastMessage(memo).body,
            time: timeAgo(item.at),
            variant: memo.unread ? "info" : "success",
            unread: memo.unread,
            href: ROUTES.client.updates,
        };
    }
    const { update } = item;
    return {
        id: update.id,
        title: update.title,
        message: update.detail,
        time: timeAgo(item.at),
        variant: update.unread ? "info" : "success",
        unread: update.unread,
        href: update.href ?? ROUTES.client.updates,
    };
}

// The overview's "Latest Notifications": the newest memos and updates from Updates & Memo.
export function LatestNotifications() {
    const data = useClientData();
    if (!data) return null;
    const items = getFeed(getMemos(data), getUpdates(data))
        .slice(0, LATEST_COUNT)
        .map(toNotice);
    return (
        <CustomList
            items={items}
            renderItem={(notice) => <Notice {...notice} />}
            emptyMessage="No notifications yet."
        />
    );
}

// Red dot beside the "Latest Notifications" title while anything is unread.
export function UnreadNotificationsDot() {
    const data = useClientData();
    if (!data || !hasUnread(data)) return null;
    return <UnreadDot label="You have unread notifications" />;
}
