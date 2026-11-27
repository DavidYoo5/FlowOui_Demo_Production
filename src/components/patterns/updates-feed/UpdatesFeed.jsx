"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bot, Plus } from "lucide-react";
import { MemoBubble } from "@/components/patterns/memo/MemoBubble";
import { MemoDialog } from "@/components/patterns/memo/MemoDialog";
import {
    getMemos,
    getUpdates,
    markMemoRead,
    markUpdateRead,
} from "@/data/updates-data";
import { UnreadDot } from "@/components/ui/UnreadDot";
import {
    FEED_FILTERS,
    countUnread,
    feedTime,
    getFeed,
    waitingOn,
} from "@/lib/updates";
import { ROUTES } from "@/lib/routes";
import { useClientData } from "@/data/client-data";
import { cn } from "@/lib/utils";
import "./UpdatesFeed.css";
import { FormMessage } from "@/components/patterns/form-message/FormMessage";

// The feed's 40px pill buttons (smaller than the shared .button).
const PRIMARY_BUTTON = "updates-feed__button updates-feed__button--primary";
const OUTLINE_BUTTON = "updates-feed__button updates-feed__button--outline";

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

// One conversation: tags, subject + whose turn, every message (yours on the right), then actions.
// Staff messages show that staff member's picture (or initials); the app's own messages
// (no author, e.g. the welcome memo) show the FlowOui robot; yours show your own picture.
function MemoCard({ memo, clientName, clientAvatar, staff, onRead, onSent }) {
    const yourTurn = waitingOn(memo) === "client";
    return (
        <li
            className={cn(
                "updates-feed__item",
                memo.unread && "updates-feed__item--unread",
            )}
        >
            <div className="updates-feed__item-header">
                <div className="updates-feed__tags">
                    <FeedTag>Memo</FeedTag>
                    {memo.unread && <FeedTag unread>Unread</FeedTag>}
                    {yourTurn && <FeedTag>Action needed</FeedTag>}
                </div>
                <time className="updates-feed__time">
                    {feedTime(memo.messages.at(-1).at)}
                </time>
            </div>
            <h2 className="updates-feed__title">
                {memo.subject} :{" "}
                <span className="updates-feed__turn">
                    {yourTurn ? "Waiting for you" : "Waiting for case team"}
                </span>
            </h2>
            <p className="updates-feed__related">{memo.related.label}</p>

            <div className="updates-feed__messages">
                {memo.messages.map((message, index) => {
                    const mine = message.from === "client";
                    return (
                        <div
                            key={index}
                            className={cn(
                                "updates-feed__message",
                                mine && "updates-feed__message--mine",
                            )}
                        >
                            <MemoBubble
                                compact
                                side={mine ? "right" : "left"}
                                robot={!mine && !message.authorId}
                                avatarSrc={
                                    mine
                                        ? clientAvatar || undefined
                                        : staff[message.authorId]?.avatar_url ||
                                          undefined
                                }
                                authorName={
                                    mine
                                        ? clientName
                                        : message.authorId
                                          ? message.authorName
                                          : "FlowOui"
                                }
                                caption={
                                    mine
                                        ? "You"
                                        : message.authorId
                                          ? message.authorName
                                          : "FlowOui"
                                }
                                message={message.body}
                            />
                        </div>
                    );
                })}
            </div>

            <div className="updates-feed__actions updates-feed__actions--end">
                {memo.related.href && (
                    <Link href={memo.related.href} className={OUTLINE_BUTTON}>
                        Open
                        <span className="visually-hidden">
                            {" "}
                            {memo.related.label}
                        </span>
                        <ArrowUpRight
                            className="updates-feed__button-icon"
                            aria-hidden
                        />
                    </Link>
                )}
                {/* Always open: clients can add to a memo while they wait for the case team */}
                <MemoDialog
                    memo={memo}
                    triggerLabel="Reply"
                    triggerClassName={OUTLINE_BUTTON}
                    onSent={onSent}
                />
                {memo.unread && (
                    <button
                        type="button"
                        onClick={() => onRead(markMemoRead, memo.id)}
                        className={OUTLINE_BUTTON}
                    >
                        Mark as read
                    </button>
                )}
            </div>
        </li>
    );
}

// One notice from the case team: check, title, detail, and a link to what it's about.
function UpdateCard({ update, onRead }) {
    return (
        <li className="updates-feed__item">
            <div className="updates-feed__item-header">
                <div className="updates-feed__tags">
                    <FeedTag filled>Update</FeedTag>
                    {update.unread && <FeedTag unread>Unread</FeedTag>}
                </div>
                <time className="updates-feed__time">
                    {feedTime(update.at)}
                </time>
            </div>
            <div className="updates-feed__update">
                {/* Updates are sent by the app itself, so they come from the FlowOui robot */}
                <span
                    role="img"
                    aria-label="From FlowOui"
                    className="updates-feed__bot"
                >
                    <Bot aria-hidden />
                </span>
                <div className="updates-feed__update-text">
                    <h2 className="updates-feed__title">{update.title}</h2>
                    {update.detail && (
                        <p className="updates-feed__detail">{update.detail}</p>
                    )}
                </div>
            </div>
            <div className="updates-feed__actions updates-feed__actions--indented">
                {update.href && (
                    <Link href={update.href} className={OUTLINE_BUTTON}>
                        Open
                        <ArrowUpRight
                            className="updates-feed__button-icon"
                            aria-hidden
                        />
                    </Link>
                )}
                {update.unread && (
                    <button
                        type="button"
                        onClick={() => onRead(markUpdateRead, update.id)}
                        className={OUTLINE_BUTTON}
                    >
                        Mark as read
                    </button>
                )}
            </div>
        </li>
    );
}

// Updates & Memo page body (BEM block: .updates-feed): filter tabs and the feed, newest first.
// `filter` comes from the URL (?filter=action). Memos and updates come from data/updates-data.js.
export function UpdatesFeed(props) {
    const data = useClientData();
    if (!data) return null;
    return <UpdatesFeedContent {...props} data={data} />;
}

function UpdatesFeedContent({ filter, data }) {
    // `data` changes after every save (send, reply, mark as read), so the feed re-renders by itself.
    const [error, setError] = useState("");
    const allItems = getFeed(getMemos(data), getUpdates(data));
    const refresh = () => setError("");

    const active = FEED_FILTERS.find((f) => f.id === filter) ?? FEED_FILTERS[0];
    const feed = allItems.filter(active.matches);
    // Red dots: on Unread when anything is unread, on Updates when an update is.
    const dotOn = {
        unread: countUnread(allItems) > 0,
        updates:
            countUnread(allItems.filter((item) => item.kind === "update")) > 0,
    };
    const clientName = data.profile.full_name || "You";

    async function markRead(mark, id) {
        setError("");
        try {
            await mark(id);
        } catch (markError) {
            setError(markError.message);
        }
    }

    return (
        <div className="updates-feed">
            <div className="updates-feed__toolbar">
                <nav
                    aria-label="Filter activity"
                    className="updates-feed__filters"
                >
                    {FEED_FILTERS.map((f) => (
                        <Link
                            key={f.id}
                            href={
                                f.id === "all"
                                    ? ROUTES.client.updates
                                    : `${ROUTES.client.updates}?filter=${f.id}`
                            }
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
                            {dotOn[f.id] && (
                                <UnreadDot
                                    label={
                                        f.id === "updates"
                                            ? "has unread updates"
                                            : "has unread items"
                                    }
                                />
                            )}
                        </Link>
                    ))}
                </nav>
                <MemoDialog
                    triggerLabel={
                        <>
                            <Plus
                                className="updates-feed__button-icon"
                                aria-hidden
                            />
                            New memo
                        </>
                    }
                    triggerClassName={PRIMARY_BUTTON}
                    onSent={refresh}
                />
            </div>

            {error && <FormMessage variant="error">{error}</FormMessage>}

            <div className="updates-feed__meta">
                <span>Latest activity</span>
                <span>Newest first</span>
            </div>

            {feed.length === 0 ? (
                <p className="updates-feed__empty">
                    {active.id === "all"
                        ? "No activity yet. Send your case team a memo any time."
                        : "Nothing here right now."}
                </p>
            ) : (
                <ul className="updates-feed__list">
                    {feed.map((item) =>
                        item.kind === "memo" ? (
                            <MemoCard
                                key={item.memo.id}
                                memo={item.memo}
                                clientName={clientName}
                                clientAvatar={data.profile.avatar_url}
                                staff={data.staff ?? {}}
                                onRead={markRead}
                                onSent={refresh}
                            />
                        ) : (
                            <UpdateCard
                                key={item.update.id}
                                update={item.update}
                                onRead={markRead}
                            />
                        ),
                    )}
                </ul>
            )}
        </div>
    );
}
