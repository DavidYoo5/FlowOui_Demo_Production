// Demo reset: puts the demo accounts (client Olivia Kim, staff Noah Patel) back to the state saved in
// data/demo-snapshot.json (save a new one with `npm run demo:save`). SERVER ONLY: writes with the
// secret key. Only the demo client's data and the two demo profiles are touched; other clients,
// staff and their data are never changed.
//
// Every saved time is moved forward by the time since the snapshot was saved, so "uploaded 40 min
// ago" still reads that way on the day of the demo.

import snapshot from "@/data/demo-snapshot.json";

export const DEMO_STAFF_ID = snapshot.staffId;
const CLIENT = snapshot.clientId;

function check({ error }, what) {
    if (error) throw new Error(`${what}: ${error.message}`);
}

// A copy of a saved row with every "…_at" time moved forward by `shift` milliseconds.
function shifted(row, shift) {
    const out = { ...row };
    for (const [key, value] of Object.entries(out)) {
        if (key.endsWith("_at") && typeof value === "string")
            out[key] = new Date(Date.parse(value) + shift).toISOString();
    }
    return out;
}

// Every file in the demo client's folder of the documents bucket (<client id>/<item>/<file>.pdf).
async function clientFiles(admin) {
    const { data: folders } = await admin.storage
        .from("documents")
        .list(CLIENT, { limit: 1000 });
    const paths = [];
    for (const folder of folders ?? []) {
        const { data: files } = await admin.storage
            .from("documents")
            .list(`${CLIENT}/${folder.name}`, { limit: 1000 });
        for (const file of files ?? [])
            paths.push(`${CLIENT}/${folder.name}/${file.name}`);
    }
    return paths;
}

export async function resetDemo(admin) {
    const shift = Date.now() - Date.parse(snapshot.savedAt);
    const at = (rows) => rows.map((row) => shifted(row, shift));

    // ---- 1. Clear the demo client's current data (AI checks and memo messages go with their rows) ----
    const files = await clientFiles(admin);
    if (files.length)
        check(await admin.storage.from("documents").remove(files), "old files");
    for (const table of [
        "documents",
        "review_requests",
        "memos",
        "updates",
        "intake_answers",
    ])
        check(
            await admin.from(table).delete().eq("client_id", CLIENT),
            `clearing ${table}`,
        );

    // ---- 2. Profiles and the application ----
    for (const { id, ...fields } of at(snapshot.profiles))
        check(
            await admin.from("profiles").update(fields).eq("id", id),
            "profile",
        );
    const application = shifted(snapshot.application, shift);
    delete application.id; // the row stays; only its contents are put back
    check(
        await admin
            .from("applications")
            .update(application)
            .eq("client_id", CLIENT),
        "application",
    );

    // ---- 3. Intake, uploads (with their PDFs) and AI checks ----
    if (snapshot.intakeAnswers.length)
        check(
            await admin.from("intake_answers").insert(at(snapshot.intakeAnswers)),
            "intake answers",
        );
    for (const { file, ...doc } of at(snapshot.documents)) {
        if (file && doc.storage_path)
            check(
                await admin.storage
                    .from("documents")
                    .upload(doc.storage_path, Buffer.from(file, "base64"), {
                        contentType: "application/pdf",
                        upsert: true,
                    }),
                `file ${doc.file_name}`,
            );
        check(await admin.from("documents").insert(doc), `upload ${doc.file_name}`);
    }
    if (snapshot.documentScans.length)
        check(
            await admin.from("document_scans").insert(at(snapshot.documentScans)),
            "AI checks",
        );

    // ---- 4. Review notes, memos, updates ----
    if (snapshot.reviewRequests.length)
        check(
            await admin.from("review_requests").insert(at(snapshot.reviewRequests)),
            "review notes",
        );
    if (snapshot.memos.length) {
        check(await admin.from("memos").insert(at(snapshot.memos)), "memos");
        if (snapshot.memoMessages.length)
            check(
                await admin.from("memo_messages").insert(at(snapshot.memoMessages)),
                "memo messages",
            );
        // Adding messages marks their memo unread (a database trigger), so put the saved
        // read/unread state back afterwards.
        for (const memo of snapshot.memos)
            check(
                await admin
                    .from("memos")
                    .update({
                        client_unread: memo.client_unread,
                        staff_unread: memo.staff_unread,
                    })
                    .eq("id", memo.id),
                "memo read state",
            );
    }
    if (snapshot.updates.length)
        check(await admin.from("updates").insert(at(snapshot.updates)), "updates");
}
