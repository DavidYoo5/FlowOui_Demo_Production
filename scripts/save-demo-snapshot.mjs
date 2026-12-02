// npm run demo:save: saves how the demo accounts look right now (client Olivia Kim, staff Noah Patel)
// to src/data/demo-snapshot.json. The "Reset demo" button on Noah's My Profile page puts this
// back (lib/demo-reset.js). Run it again whenever you've set up a demo state you want to keep.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.
//
// Saved: both profiles (contact details, picture, visa, assigned RCIC…), Olivia's application,
// intake answers, uploads (with the PDFs themselves), AI checks, review notes, memos and their
// messages, and her updates. Times are saved as they are; the reset moves them all forward by the
// time since saving, so "uploaded 40 min ago" still reads that way on the day of the demo.
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const CLIENT_NAME = "Olivia Kim";
const STAFF_NAME = "Noah Patel";
const OUT = "src/data/demo-snapshot.json";

function readEnv(file) {
    return Object.fromEntries(
        readFileSync(file, "utf8")
            .split(/\r?\n/)
            .filter((line) => /^[A-Z_]+=/.test(line))
            .map((line) => {
                const at = line.indexOf("=");
                return [
                    line.slice(0, at),
                    line
                        .slice(at + 1)
                        .trim()
                        .replace(/^["']|["']$/g, ""),
                ];
            }),
    );
}

const env = { ...readEnv(".env.local"), ...process.env };
const db = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false } },
);

const rows = async (query, what) => {
    const { data, error } = await query;
    if (error) throw new Error(`${what}: ${error.message}`);
    return data;
};

// Profile fields the reset puts back (not the email, role or sign-in).
const PROFILE_FIELDS =
    "id, full_name, phone, country, city, avatar_url, job_title, visa_type, due_date, " +
    "application_ref, assigned_to, activity_seen_at, email_notifications";

const client = await rows(
    db.from("profiles").select(PROFILE_FIELDS).eq("full_name", CLIENT_NAME).eq("role", "client").single(),
    CLIENT_NAME,
);
const staff = await rows(
    db.from("profiles").select(PROFILE_FIELDS).eq("full_name", STAFF_NAME).eq("role", "staff").single(),
    STAFF_NAME,
);
const byClient = (table, order = "created_at") =>
    rows(db.from(table).select("*").eq("client_id", client.id).order(order), table);

const [application, intakeAnswers, documents, documentScans, reviewRequests, memos, updates] =
    await Promise.all([
        rows(db.from("applications").select("*").eq("client_id", client.id).single(), "application"),
        byClient("intake_answers", "step_id"),
        byClient("documents"),
        byClient("document_scans"),
        byClient("review_requests"),
        byClient("memos"),
        byClient("updates"),
    ]);
const memoMessages = memos.length
    ? await rows(
          db.from("memo_messages").select("*").in("memo_id", memos.map((m) => m.id)).order("created_at"),
          "memo messages",
      )
    : [];

// Each upload's PDF, kept in the snapshot so the reset doesn't depend on files in storage.
for (const doc of documents) {
    if (!doc.storage_path) continue;
    const { data, error } = await db.storage.from("documents").download(doc.storage_path);
    if (error) throw new Error(`file for ${doc.file_name}: ${error.message}`);
    doc.file = Buffer.from(await data.arrayBuffer()).toString("base64");
}

const snapshot = {
    savedAt: new Date().toISOString(),
    clientId: client.id,
    staffId: staff.id,
    profiles: [client, staff],
    application,
    intakeAnswers,
    documents,
    documentScans,
    reviewRequests,
    memos,
    memoMessages,
    updates,
};
writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + "\n");
console.log(
    `Saved the demo to ${OUT}: ${intakeAnswers.length} intake steps, ${documents.length} uploads, ` +
        `${documentScans.length} AI checks, ${reviewRequests.length} review notes, ${memos.length} memos ` +
        `(${memoMessages.length} messages), ${updates.length} updates.`,
);
