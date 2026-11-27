// The signed-in client's data, loaded from Supabase and shared by every client screen.
// Browser only: call these from "use client" components.
//
//   const data = useClientData();   // null until loaded (render nothing yet), then the data below
//   if (!data) return null;
//   getIntakeAnswers(data)          // selectors in intake-data / checklist-data / updates-data
//
// Saves (saveStepAnswer, uploadDocument, createMemo, ...) go through mutate(): the screen updates
// straight away, then the change is written to its table. If the write fails the screen goes back
// to how it was and the promise rejects, so forms can show an error.
// Components get the data as a value (not by calling a getter in render) because the
// React Compiler caches calls that have no inputs.
//
// Data shape (each part comes from its own table, see supabase/schema.sql):
//   profile      profiles: { id, email, full_name, phone, country, city, avatar_url,
//                visa_type, due_date, application_ref }   (visa type and due date are set by staff)
//   application  applications: { id, status, progress, submitted_at }
//   answers      intake_answers: { [stepId]: answer }      intakeSavedAt  applications.intake_saved_at
//   documents    documents: [{ id, slug, file_name, file_size, storage_path, status, review_notes,
//                created_at }], oldest first
//   memos        memos + memo_messages: [Memo]    updates  updates: [Update]
//   staff        staff_directory() function: { [staffId]: { full_name, avatar_url, job_title } }, for who
//                wrote each memo message and reviewed each document
//   reviewRequests  review_requests still open: what the case team asked to change in the intake
//                (shape in data/intake-data.js getReviewRequests)
//                (shapes in data/updates-data.js)

import { useSyncExternalStore } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const PROFILE_COLUMNS =
    "id, email, full_name, role, phone, country, city, avatar_url, visa_type, due_date, application_ref";

// status: "idle" (not loaded) | "loading" | "ready" | "signed-out" | "error"
let state = { status: "idle" };
const listeners = new Set();

function setState(next) {
    state = next;
    listeners.forEach((listener) => listener());
}

export const supabase = () => getSupabaseBrowserClient();

// A random id for new rows, so the screen can show them before the database answers.
export const newId = () => crypto.randomUUID();

// The loaded data, for saves. Throws if called before it's loaded (a save button can't be on screen then).
export function currentData() {
    if (state.status !== "ready")
        throw new Error(
            "Your information hasn't loaded yet. Refresh the page and try again.",
        );
    return state.data;
}

// Shows change(data) straight away, then runs write(). If write fails, puts the data back and
// throws a message the form can show. write returns a Supabase result ({ error }) or throws.
export async function mutate(change, write) {
    if (state.status !== "ready") return;
    const before = state.data;
    setState({ ...state, data: change(before) });
    try {
        const result = await write();
        if (result?.error) throw result.error;
    } catch (error) {
        console.error("Saving failed", error);
        if (state.status === "ready") setState({ ...state, data: before });
        throw new Error(
            "We couldn't save your changes. Check your connection and try again.",
        );
    }
}

// After the profile page saves: show the new name, picture and details everywhere straight away.
export function updateLoadedProfile(changes) {
    if (state.status !== "ready") return;
    setState({
        ...state,
        data: { ...state.data, profile: { ...state.data.profile, ...changes } },
    });
}

// Forget the loaded data (sign-in / sign-out), so the next screen loads the new user's own.
export function resetClientData() {
    state = { status: "idle" };
}

// ---- Rows → the shape above -------------------------------------------------

const toMemo = (row) => ({
    id: row.id,
    subject: row.subject,
    related: row.related,
    unread: row.client_unread,
    messages: [...(row.memo_messages ?? [])]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((message) => ({
            from: message.sender,
            authorId: message.author_id, // null: written by the app (e.g. the welcome memo)
            authorName: message.author_name,
            body: message.body,
            at: message.created_at,
        })),
});

const toUpdate = (row) => ({
    id: row.id,
    title: row.title,
    detail: row.detail,
    href: row.href,
    at: row.created_at,
    unread: row.unread,
});

const check = ({ data, error }) => {
    if (error) throw error;
    return data;
};

async function load() {
    const db = supabase();
    try {
        const {
            data: { user },
        } = await db.auth.getUser();
        if (!user) return setState({ status: "signed-out" });

        const profile = check(
            await db
                .from("profiles")
                .select(PROFILE_COLUMNS)
                .eq("id", user.id)
                .single(),
        );
        if (profile.role !== "client") {
            return setState({
                status: "error",
                message:
                    "These pages are for clients. Sign in with a client account to see them.",
            });
        }

        const mine = (table, columns) =>
            db.from(table).select(columns).eq("client_id", user.id);
        const [
            application,
            answers,
            documents,
            memos,
            updates,
            requests,
            staff,
        ] = await Promise.all([
            mine(
                "applications",
                "id, status, progress, intake_saved_at, submitted_at",
            ).maybeSingle(),
            mine("intake_answers", "step_id, answer"),
            mine(
                "documents",
                "id, slug, file_name, file_size, storage_path, status, review_notes, reviewed_by, created_at",
            ).order("created_at"),
            mine(
                "memos",
                "id, subject, related, client_unread, created_at, memo_messages(sender, author_id, author_name, body, created_at)",
            ).order("created_at"),
            mine(
                "updates",
                "id, title, detail, href, unread, created_at",
            ).order("created_at"),
            mine(
                "review_requests",
                "id, step_id, field_name, category, label, message, created_by_name, created_at",
            )
                .is("resolved_at", null)
                .order("created_at"),
            // Staff names and pictures only (database function, see supabase/schema.sql).
            db.rpc("staff_directory"),
        ]).then((results) => results.map(check));

        if (!application) {
            throw new Error(
                "This account has no application yet. Run supabase/schema.sql again.",
            );
        }

        setState({
            status: "ready",
            data: {
                profile,
                application: {
                    id: application.id,
                    status: application.status,
                    progress: application.progress,
                    submitted_at: application.submitted_at,
                },
                answers: Object.fromEntries(
                    answers.map((row) => [row.step_id, row.answer]),
                ),
                intakeSavedAt: application.intake_saved_at ?? undefined,
                documents,
                // A memo with no messages yet (its first message failed to send) has nothing to show.
                memos: memos.map(toMemo).filter((memo) => memo.messages.length),
                updates: updates.map(toUpdate),
                staff: Object.fromEntries(staff.map((row) => [row.id, row])),
                reviewRequests: requests.map((row) => ({
                    id: row.id,
                    stepId: row.step_id,
                    fieldName: row.field_name,
                    category: row.category,
                    label: row.label,
                    message: row.message,
                    createdByName: row.created_by_name,
                    at: row.created_at,
                })),
            },
        });
    } catch (error) {
        console.error("Loading client data failed", error);
        setState({
            status: "error",
            message:
                "We couldn't load your information. Refresh the page and try again.",
        });
    }
}

// Starts loading on the first subscriber. Used by useClientDataState.
function subscribeClientData(listener) {
    listeners.add(listener);
    if (state.status === "idle") {
        state = { status: "loading" };
        load();
    }
    return () => listeners.delete(listener);
}

const SERVER_STATE = { status: "idle" };

// { status, data?, message? }: for the banner that explains why a page is empty.
export function useClientDataState() {
    return useSyncExternalStore(
        subscribeClientData,
        () => state,
        () => SERVER_STATE,
    );
}

// The data once it's loaded, else null.
export function useClientData() {
    const current = useClientDataState();
    return current.status === "ready" ? current.data : null;
}
