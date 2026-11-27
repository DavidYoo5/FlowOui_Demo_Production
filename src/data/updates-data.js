// Memos (memos + memo_messages tables) and case updates (updates table).
//   Memo    { id, subject, related, messages: [{ from: "client" | "staff", authorName, body, at }], unread }
//           `unread` = a staff message the client hasn't opened.
//   Update  { id, title, detail, href, at, unread }   (sent by the case team).
// A new client starts with a welcome memo and an "account ready" update, made by the database
// when the account is created (create_client_records in supabase/schema.sql).

import { RELATED_OPTIONS, countUnread, getFeed } from "@/lib/updates";
import { currentData, mutate, newId, supabase } from "./client-data";

export const getMemos = (data) => data.memos;
export const getUpdates = (data) => data.updates;
// Any memo or update the client hasn't read yet (red dots on the overview and in the sidebar).
export const hasUnread = (data) =>
    countUnread(getFeed(getMemos(data), getUpdates(data))) > 0;

const clientMessage = (body) => ({
    from: "client",
    authorName: currentData().profile.full_name || "You",
    body,
    at: new Date().toISOString(),
});

const changeMemo = (data, memoId, change) => ({
    ...data,
    memos: data.memos.map((memo) => (memo.id === memoId ? change(memo) : memo)),
});

const insertMessage = (memoId, message) =>
    supabase().from("memo_messages").insert({
        memo_id: memoId,
        sender: "client",
        author_id: currentData().profile.id,
        author_name: message.authorName,
        body: message.body,
    });

// The client starts a conversation. related: one of RELATED_OPTIONS (lib/updates.js).
export async function createMemo({ subject, related, body }) {
    const { profile } = currentData();
    const memo = {
        id: newId(),
        subject,
        related: {
            value: related.value,
            label: related.label,
            href: RELATED_OPTIONS.find(
                (option) => option.value === related.value,
            )?.href,
        },
        messages: [clientMessage(body)],
        unread: false,
    };
    return mutate(
        (data) => ({ ...data, memos: [...data.memos, memo] }),
        async () => {
            const created = await supabase().from("memos").insert({
                id: memo.id,
                client_id: profile.id,
                subject: memo.subject,
                related: memo.related,
            });
            if (created.error) return created;
            return insertMessage(memo.id, memo.messages[0]);
        },
    );
}

// Adds a reply from the client. Replying means the client has read the memo.
export async function addMessage(memoId, { body }) {
    const message = clientMessage(body);
    return mutate(
        (data) =>
            changeMemo(data, memoId, (memo) => ({
                ...memo,
                messages: [...memo.messages, message],
                unread: false,
            })),
        async () => {
            const sent = await insertMessage(memoId, message);
            if (sent.error) return sent;
            return supabase()
                .from("memos")
                .update({ client_unread: false })
                .eq("id", memoId);
        },
    );
}

export async function markMemoRead(memoId) {
    return mutate(
        (data) =>
            changeMemo(data, memoId, (memo) => ({ ...memo, unread: false })),
        () =>
            supabase()
                .from("memos")
                .update({ client_unread: false })
                .eq("id", memoId),
    );
}

export async function markUpdateRead(updateId) {
    return mutate(
        (data) => ({
            ...data,
            updates: data.updates.map((update) =>
                update.id === updateId ? { ...update, unread: false } : update,
            ),
        }),
        () =>
            supabase()
                .from("updates")
                .update({ unread: false })
                .eq("id", updateId),
    );
}
