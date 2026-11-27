// Run: node --test src/lib/updates.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHECKLIST_ITEMS } from "../data/checklist-items.js";
import {
    FEED_FILTERS,
    RELATED_OPTIONS,
    countUnread,
    feedTime,
    getFeed,
    timeAgo,
    toMemo,
    toUpdate,
    waitingOn,
} from "./updates.js";

const at = (iso) => ({
    from: "staff",
    authorName: "Maya",
    body: "hi",
    at: iso,
});

test("feed: newest first, filters by whose turn and unread", () => {
    const staffMemo = {
        id: "m1",
        messages: [at("2026-11-02T10:00:00.000Z")],
        unread: true,
    };
    const clientMemo = {
        id: "m2",
        messages: [{ ...at("2026-11-03T10:00:00.000Z"), from: "client" }],
        unread: false,
    };
    const update = { id: "u1", at: "2026-11-01T10:00:00.000Z", unread: false };
    const feed = getFeed([staffMemo, clientMemo], [update]);

    assert.deepEqual(
        feed.map((item) => (item.memo ?? item.update).id),
        ["m2", "m1", "u1"],
    );
    assert.equal(waitingOn(staffMemo), "client");
    assert.equal(waitingOn(clientMemo), "team");
    const ids = (filterId) =>
        feed
            .filter(FEED_FILTERS.find((f) => f.id === filterId).matches)
            .map((i) => (i.memo ?? i.update).id);
    assert.deepEqual(ids("memos"), ["m2", "m1"]);
    assert.deepEqual(ids("updates"), ["u1"]);
    assert.deepEqual(ids("action"), ["m1"]);
    assert.deepEqual(ids("unread"), ["m1"]);
    assert.equal(countUnread(feed), 1);
});

test("times read naturally", () => {
    const now = new Date("2026-11-20T15:00:00").getTime();
    assert.equal(
        timeAgo(new Date(now - 20_000).toISOString(), now),
        "Just now",
    );
    assert.equal(
        timeAgo(new Date(now - 30 * 60_000).toISOString(), now),
        "30m ago",
    );
    assert.equal(
        timeAgo(new Date(now - 3 * 3_600_000).toISOString(), now),
        "3h ago",
    );
    assert.equal(
        timeAgo(new Date(now - 2 * 86_400_000).toISOString(), now),
        "2d ago",
    );
    assert.equal(
        feedTime(new Date("2026-11-20T09:30:00").toISOString(), now),
        "Today, 9:30 AM",
    );
    assert.equal(
        feedTime(new Date("2026-11-19T15:10:00").toISOString(), now),
        "Yesterday, 3:10 PM",
    );
    assert.equal(
        feedTime(new Date("2026-11-02T11:20:00").toISOString(), now),
        "Nov 2, 11:20 AM",
    );
});

test("related options cover general, intake, checklist and each document", () => {
    assert.equal(RELATED_OPTIONS.length, 3 + CHECKLIST_ITEMS.length);
    assert.equal(
        RELATED_OPTIONS.find((o) => o.value === "doc:passport").href,
        "/client/checklist/passport",
    );
});

test("database rows: memo messages in order, unread until opened, Open link from the related option", () => {
    const message = (author_role, created_at, body = "hi") => ({
        author_role,
        author_name: author_role === "staff" ? "Maya" : "Alice Kim",
        body,
        created_at,
    });
    const row = {
        id: "m1",
        subject: "Bank letter",
        related_value: "doc:passport",
        related_label: "Document · Passport",
        client_read_at: null,
        memo_messages: [
            message("staff", "2026-11-02T10:00:00+00:00", "Yes"),
            message("client", "2026-11-01T10:00:00+00:00", "Is a scan OK?"),
        ],
    };

    const memo = toMemo(row);
    assert.deepEqual(
        memo.messages.map((m) => m.body),
        ["Is a scan OK?", "Yes"],
    ); // oldest first
    assert.equal(memo.related.href, "/client/checklist/passport");
    assert.equal(memo.unread, true); // a staff message, never opened
    assert.equal(waitingOn(memo), "client");

    assert.equal(
        toMemo({ ...row, client_read_at: "2026-11-03T00:00:00+00:00" }).unread,
        false,
    ); // opened after it
    assert.equal(
        toMemo({ ...row, client_read_at: "2026-11-01T12:00:00+00:00" }).unread,
        true,
    ); // a newer staff reply
    assert.equal(
        toMemo({ ...row, memo_messages: [row.memo_messages[1]] }).unread,
        false,
    ); // only the client wrote
    assert.equal(
        toMemo({ ...row, related_value: "general" }).related.href,
        undefined,
    );
});

test("database rows: a notification becomes an update", () => {
    const update = toUpdate({
        id: "u1",
        title: "Your account is ready",
        message: "Start your intake.",
        link: "/client/intake",
        created_at: "2026-11-01T10:00:00+00:00",
        is_read: false,
    });
    assert.deepEqual(update, {
        id: "u1",
        title: "Your account is ready",
        detail: "Start your intake.",
        href: "/client/intake",
        at: "2026-11-01T10:00:00+00:00",
        unread: true,
    });
});
