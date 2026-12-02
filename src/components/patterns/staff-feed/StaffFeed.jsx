"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import {
    markActivitySeen,
    replyToMemo,
    setMemoRead,
    startMemo,
} from "@/app/staff/actions";
import { CustomForm } from "@/components/patterns/custom-form/CustomForm";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { FilterBar } from "@/components/patterns/filter-bar/FilterBar";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";
import { MemoBubble } from "@/components/patterns/memo/MemoBubble";
import { Avatar } from "@/components/ui/Avatar";
import { UnreadDot } from "@/components/ui/UnreadDot";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Textarea } from "@/components/ui/Textarea";
import { TextLink } from "@/components/ui/TextLink";
import { ROUTES } from "@/lib/routes";
import { RELATED_OPTIONS, feedTime, isActivityNew } from "@/lib/updates";
import { cn } from "@/lib/utils";
import { VISA_TYPES } from "@/lib/visa-types";
// Same cards, tags, bubbles and tabs as the client's Updates & Memo page, plus a few staff extras.
import "@/components/patterns/updates-feed/UpdatesFeed.css";
import "./StaffFeed.css";

const PRIMARY_BUTTON = "updates-feed__button updates-feed__button--primary";
const OUTLINE_BUTTON = "updates-feed__button updates-feed__button--outline";

// The tabs. `matches` decides which feed items show; client activity shows under All and Updates.
const STAFF_FEED_FILTERS = [
    { id: "all", label: "All activity", matches: () => true },
    { id: "memos", label: "Memos", matches: (item) => item.kind === "memo" },
    {
        id: "updates",
        label: "Updates",
        matches: (item) => item.kind === "activity",
    },
    {
        id: "waiting",
        label: "Waiting on you",
        matches: (item) => item.kind === "memo" && item.memo.waitingOnStaff,
    },
    {
        id: "unread",
        label: "Unread",
        // Unopened client memos and client activity you haven't seen yet
        matches: (item) =>
            item.kind === "memo" ? item.memo.staffUnread : item.isNew,
    },
];

const clientName = (client) => client?.full_name || client?.email || "Client";

// This page's URL with its filters, e.g. /staff/updates?filter=unread&visa=study_permit&q=maya
//   { filter, client, q, visa }: leave one out (or "") for "any"
function feedHref({ filter, client, q, visa }) {
    const params = new URLSearchParams();
    if (filter && filter !== "all") params.set("filter", filter);
    if (client) params.set("client", client);
    if (q) params.set("q", q);
    if (visa) params.set("visa", visa);
    const query = params.toString();
    return query ? `${ROUTES.staff.updates}?${query}` : ROUTES.staff.updates;
}

// unread: the red "Unread" pill.
function FeedTag({ children, filled, unread }) {
    return (
        <span
            className={cn(
                "updates-feed__tag",
                filled && "updates-feed__tag--filled",
                unread && "updates-feed__tag--unread",
            )}
        >
            {children}
        </span>
    );
}

// Times are in the viewer's time zone, so the server's text may differ: don't warn about it.
function FeedTime({ at }) {
    return (
        <time className="updates-feed__time" suppressHydrationWarning>
            {feedTime(at)}
        </time>
    );
}

// Who a feed item is about: picture and name, linking to their client page.
function ClientLine({ client }) {
    if (!client) return null;
    return (
        <Link
            href={ROUTES.staff.client(client.id)}
            className="staff-feed__client"
        >
            <Avatar src={client.avatar_url} name={client.full_name} />
            <span className="staff-feed__client-name">
                {clientName(client)}
            </span>
        </Link>
    );
}

// Staff Updates & Memo page body: tabs, client filter, New memo, then memos and client activity,
// newest first. Uses the updates-feed block's styles (BEM block .staff-feed for the extras).
//   memos, activity   from listMemos / listActivity (lib/staff-data.js), already narrowed to `clientId`
//   clients           [{ id, full_name, email }] for the pickers
//   staffAvatars      { [staffId]: avatar_url }, for staff message bubbles
//   me                the signed-in staff member's id (their own messages say "You")
//   activitySeenAt    when they last opened the Updates tab (profiles.activity_seen_at): newer
//                     client activity is "new" (red dot on Updates, "New" tag on the card)
//   filter, clientId, search, visa   the current filters (from the URL)
//   mine              true for "Assigned to me" (?client=me): only your clients, no one `clientId`
export function StaffFeed({
    memos,
    activity,
    clients,
    staffAvatars,
    me,
    activitySeenAt = null,
    filter,
    clientId,
    mine = false,
    search = "",
    visa = "",
}) {
    // The client drop-down's value: "" (all), "me" (assigned to me) or one client's id.
    const client = mine ? "me" : (clientId ?? "");
    // The URL for these filters with some changed.
    const hrefWith = (changes) =>
        feedHref({ filter, client, q: search, visa, ...changes });
    const filtered = Boolean(search || visa || client);
    const active =
        STAFF_FEED_FILTERS.find((f) => f.id === filter) ??
        STAFF_FEED_FILTERS[0];
    // "New" tags use the time from when the page opened, so they stay put while you read, even
    // though opening the Updates tab marks everything as seen.
    const [seenAt] = useState(activitySeenAt);
    const isNew = (event) => isActivityNew(event.at, seenAt);
    const newActivity = activity.some((event) =>
        isActivityNew(event.at, activitySeenAt),
    );
    const dotOn = {
        memos: memos.some((memo) => memo.staffUnread),
        updates: newActivity,
        unread: memos.some((memo) => memo.staffUnread) || newActivity,
    };

    // Opening the Updates tab counts as seeing the client activity (clears the dots).
    useEffect(() => {
        if (active.id === "updates" && newActivity) markActivitySeen();
    }, [active.id, newActivity]);

    const feed = [
        ...memos.map((memo) => ({ kind: "memo", at: memo.lastAt, memo })),
        ...activity.map((event) => ({
            kind: "activity",
            at: event.at,
            event,
            isNew: isNew(event),
        })),
    ]
        .filter(active.matches)
        .sort((a, b) => b.at.localeCompare(a.at));

    // Only one thing to write at a time: one reply box, or the New memo form. Opening one closes
    // the other. Everything starts closed: a reply box opens only when its Reply is clicked.
    // focus: true when opened by a click, so the cursor goes straight into the box.
    const [open, setOpen] = useState({});
    const composing = Boolean(open.compose);
    const openReply = (memoId) => setOpen({ reply: memoId, focus: true });
    const closeAll = () => setOpen({});

    return (
        <div className="updates-feed">
            <div className="updates-feed__toolbar">
                <nav
                    aria-label="Filter activity"
                    className="updates-feed__filters"
                >
                    {STAFF_FEED_FILTERS.map((f) => (
                        <Link
                            key={f.id}
                            href={hrefWith({ filter: f.id })}
                            scroll={false}
                            aria-current={
                                f.id === active.id ? "page" : undefined
                            }
                            className={cn(
                                "updates-feed__filter",
                                f.id === active.id &&
                                    "updates-feed__filter--active",
                            )}
                        >
                            {f.label}
                            {/* Red dots: Memos (unopened client memo), Updates (new client
                                activity), Unread (either) */}
                            {dotOn[f.id] && (
                                <UnreadDot
                                    label={`has unread ${f.label.toLowerCase()}`}
                                />
                            )}
                        </Link>
                    ))}
                </nav>
                {!composing && (
                    <button
                        type="button"
                        onClick={() => setOpen({ compose: true })}
                        className={PRIMARY_BUTTON}
                    >
                        <Plus
                            className="updates-feed__button-icon"
                            aria-hidden
                        />
                        New memo
                    </button>
                )}
            </div>

            <FilterBar
                action={ROUTES.staff.updates}
                // Keep the chosen tab when a filter changes.
                hidden={{ filter: filter === "all" ? "" : filter }}
                search={{
                    value: search,
                    label: "Search by client name, email or application number",
                    placeholder: "Search client name or application ID",
                }}
                filters={[
                    {
                        name: "visa",
                        label: "Visa type",
                        value: visa,
                        options: [
                            { value: "", label: "All visa types" },
                            ...VISA_TYPES,
                            { value: "none", label: "No visa type yet" },
                        ],
                    },
                    {
                        name: "client",
                        label: "Clients",
                        value: client,
                        // Just All / Assigned to me (search finds one client). A link from a
                        // client's page (?client=<id>) adds that client, so the drop-down says so.
                        options: [
                            { value: "", label: "All clients" },
                            { value: "me", label: "Assigned to me" },
                            ...clients
                                .filter((c) => c.id === clientId)
                                .map((c) => ({
                                    value: c.id,
                                    label: clientName(c),
                                })),
                        ],
                    },
                ]}
            />
            {filtered && (
                <p className="staff-feed__filter-note">
                    Showing filtered results.{" "}
                    <TextLink
                        href={hrefWith({ q: "", visa: "", client: "" })}
                        size="sm"
                    >
                        Clear filters
                    </TextLink>
                </p>
            )}

            {composing && (
                <NewMemoForm
                    clients={clients}
                    defaultClientId={clientId}
                    onDone={closeAll}
                />
            )}

            <div className="updates-feed__meta">
                <span>Latest activity</span>
                <span>Newest first</span>
            </div>

            {feed.length === 0 ? (
                <p className="updates-feed__empty">
                    {filtered
                        ? "Nothing matches these filters."
                        : active.id === "waiting"
                          ? "You're all caught up: no client is waiting for a reply."
                          : active.id === "unread"
                            ? "Nothing unread right now."
                            : "No activity yet."}
                </p>
            ) : (
                <ul className="updates-feed__list">
                    {feed.map((item) =>
                        item.kind === "memo" ? (
                            <MemoCard
                                key={item.memo.id}
                                memo={item.memo}
                                staffAvatars={staffAvatars}
                                me={me}
                                replying={open.reply === item.memo.id}
                                focusReply={open.focus}
                                onReply={() => openReply(item.memo.id)}
                                onCloseReply={closeAll}
                            />
                        ) : (
                            <ActivityCard
                                key={item.event.id}
                                event={item.event}
                                isNew={item.isNew}
                            />
                        ),
                    )}
                </ul>
            )}
        </div>
    );
}

// One conversation, from the staff side: client's messages on the left, staff on the right.
// replying: this card's reply box is the open one (StaffFeed allows one at a time).
function MemoCard({
    memo,
    staffAvatars,
    me,
    replying,
    focusReply,
    onReply,
    onCloseReply,
}) {
    const [marking, startMarking] = useTransition();
    const [markError, setMarkError] = useState("");
    const [result, formAction] = useActionState(async (previous, formData) => {
        const next = await replyToMemo(previous, formData);
        if (next.ok) onCloseReply();
        return next;
    }, null);

    function toggleRead() {
        setMarkError("");
        startMarking(async () => {
            const done = await setMemoRead(memo.id, memo.staffUnread);
            if (!done.ok) setMarkError(done.message);
        });
    }

    return (
        <li
            id={`memo-${memo.id}`}
            className={cn(
                "updates-feed__item",
                memo.staffUnread && "updates-feed__item--unread",
            )}
        >
            <div className="updates-feed__item-header">
                <div className="updates-feed__tags">
                    <FeedTag>Memo</FeedTag>
                    {memo.staffUnread && <FeedTag unread>Unread</FeedTag>}
                    {memo.waitingOnStaff && <FeedTag>Action needed</FeedTag>}
                </div>
                <FeedTime at={memo.lastAt} />
            </div>
            <ClientLine client={memo.client} />
            <h2 className="updates-feed__title">
                {memo.subject} :{" "}
                <span className="updates-feed__turn">
                    {memo.waitingOnStaff
                        ? "Waiting for you"
                        : memo.unread
                          ? "Not read by client yet"
                          : "Waiting for client"}
                </span>
            </h2>
            <p className="updates-feed__related">
                {memo.related?.label ?? "General question"}
            </p>

            <div className="updates-feed__messages">
                {memo.messages.map((message, index) => {
                    const fromStaff = message.from === "staff";
                    return (
                        <div
                            key={index}
                            className={cn(
                                "updates-feed__message",
                                fromStaff && "updates-feed__message--mine",
                            )}
                        >
                            {/* Staff: their own picture (or initials). No author: the app
                                wrote it (e.g. the welcome memo), so the FlowOui robot. */}
                            <MemoBubble
                                compact
                                side={fromStaff ? "right" : "left"}
                                robot={fromStaff && !message.authorId}
                                avatarSrc={
                                    fromStaff
                                        ? staffAvatars[message.authorId] ||
                                          undefined
                                        : memo.client?.avatar_url || undefined
                                }
                                authorName={
                                    fromStaff
                                        ? message.authorId
                                            ? message.authorName || "Case team"
                                            : "FlowOui"
                                        : clientName(memo.client)
                                }
                                caption={
                                    fromStaff
                                        ? !message.authorId
                                            ? "FlowOui"
                                            : message.authorId === me
                                              ? "You"
                                              : message.authorName ||
                                                "Case team"
                                        : clientName(memo.client)
                                }
                                message={message.body}
                            />
                        </div>
                    );
                })}
            </div>

            {replying && (
                <form
                    key={result?.ok ? `sent-${memo.messages.length}` : "reply"}
                    action={formAction}
                    className="staff-feed__reply"
                >
                    <input type="hidden" name="memoId" value={memo.id} />
                    <Textarea
                        name="body"
                        aria-label={`Reply to “${memo.subject}”`}
                        placeholder={`Reply to ${clientName(memo.client)}…`}
                        rows={3}
                        autoFocus={focusReply}
                        maxLength={5000}
                        required
                    />
                    <FormMessage variant="error">
                        {result && !result.ok && result.message}
                    </FormMessage>
                    <div className="updates-feed__actions updates-feed__actions--end">
                        <TextLink size="sm" onClick={onCloseReply}>
                            Cancel
                        </TextLink>
                        <SubmitButton pendingLabel="Sending…">
                            Send reply
                        </SubmitButton>
                    </div>
                </form>
            )}

            <FormMessage variant="error">{markError}</FormMessage>
            <div className="updates-feed__actions updates-feed__actions--end">
                {memo.client && (
                    <Link
                        href={ROUTES.staff.client(memo.client.id)}
                        className={OUTLINE_BUTTON}
                    >
                        Open client
                        <ArrowUpRight
                            className="updates-feed__button-icon"
                            aria-hidden
                        />
                    </Link>
                )}
                {!replying && (
                    <button
                        type="button"
                        onClick={onReply}
                        className={OUTLINE_BUTTON}
                    >
                        Reply
                    </button>
                )}
                <button
                    type="button"
                    onClick={toggleRead}
                    disabled={marking}
                    className={OUTLINE_BUTTON}
                >
                    {marking
                        ? "Saving…"
                        : memo.staffUnread
                          ? "Mark as read"
                          : "Mark as unread"}
                </button>
            </div>
        </li>
    );
}

// Something a client did (uploaded a document, submitted their intake, joined).
function ActivityCard({ event, isNew }) {
    return (
        <li
            className={cn(
                "updates-feed__item",
                isNew && "updates-feed__item--unread",
            )}
        >
            <div className="updates-feed__item-header">
                <div className="updates-feed__tags">
                    <FeedTag filled>Activity</FeedTag>
                    {isNew && <FeedTag unread>New</FeedTag>}
                </div>
                <FeedTime at={event.at} />
            </div>
            <div className="updates-feed__update">
                <span className="updates-feed__check">
                    <Check strokeWidth={3} aria-hidden />
                </span>
                <div className="updates-feed__update-text">
                    <h2 className="updates-feed__title">
                        {clientName(event.client)}: {event.title}
                    </h2>
                    {event.detail && (
                        <p className="updates-feed__detail">{event.detail}</p>
                    )}
                </div>
            </div>
            {event.href && (
                <div className="updates-feed__actions updates-feed__actions--indented">
                    <Link href={event.href} className={OUTLINE_BUTTON}>
                        Open client
                        <ArrowUpRight
                            className="updates-feed__button-icon"
                            aria-hidden
                        />
                    </Link>
                </div>
            )}
        </li>
    );
}

// Start a memo to any client: who, subject, what it's about, message.
function NewMemoForm({ clients, defaultClientId, onDone }) {
    const [result, formAction] = useActionState(async (previous, formData) => {
        const next = await startMemo(previous, formData);
        if (next.ok) onDone();
        return next;
    }, null);
    return (
        <CustomForm action={formAction} className="staff-feed__new">
            <h2 className="staff-feed__new-title">New memo</h2>
            <div className="staff-feed__grid">
                <FormField id="memoClient" label="To">
                    <Select
                        id="memoClient"
                        name="clientId"
                        defaultValue={defaultClientId ?? ""}
                        required
                    >
                        <option value="" disabled>
                            Choose a client
                        </option>
                        {clients.map((client) => (
                            <option key={client.id} value={client.id}>
                                {clientName(client)}
                            </option>
                        ))}
                    </Select>
                </FormField>
                <FormField id="memoRelated" label="About">
                    <Select
                        id="memoRelated"
                        name="related"
                        defaultValue="general"
                    >
                        {RELATED_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </Select>
                </FormField>
            </div>
            <FormField id="memoSubject" label="Subject">
                <Input
                    id="memoSubject"
                    name="subject"
                    placeholder="e.g. Passport photo page"
                    maxLength={200}
                    required
                />
            </FormField>
            <FormField id="memoBody" label="Message">
                <Textarea
                    id="memoBody"
                    name="body"
                    placeholder="What do you need from the client, or what should they know?"
                    maxLength={5000}
                    rows={4}
                    required
                />
            </FormField>
            <FormMessage variant="error">
                {result && !result.ok && result.message}
            </FormMessage>
            <div className="updates-feed__actions updates-feed__actions--end">
                <TextLink size="sm" onClick={onDone}>
                    Cancel
                </TextLink>
                <SubmitButton pendingLabel="Sending…">Send memo</SubmitButton>
            </div>
        </CustomForm>
    );
}
