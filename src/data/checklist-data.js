// Document checklist. Each upload is a row in the documents table, and the PDF itself is stored
// in the private "documents" storage bucket at <client id>/<item id>/<file id>.pdf.
// A re-upload is a new row, so the newest row for a document is its current state;
// items with no row yet are "required" ("optional" for If applicable documents).
// Which documents a client needs depends on their visa type (checklistFor in checklist-items.js).

import { checklistFor } from "./checklist-items.js";
import { currentData, mutate, newId, supabase } from "./client-data";

// Every checklist item with its newest upload merged in:
// { ...item, status, fileName, fileSize, filePath, submittedAt, staffComment, reviewedBy }.
export function getChecklist(data) {
    const latest = {};
    for (const doc of data.documents) latest[doc.slug] = doc; // documents are oldest first
    return checklistFor(data.profile.visa_type).map((item) => {
        const doc = latest[item.id];
        if (!doc)
            return { ...item, status: item.optional ? "optional" : "required" };
        return {
            ...item,
            status: doc.status,
            fileName: doc.file_name,
            fileSize: doc.file_size,
            filePath: doc.storage_path ?? undefined,
            submittedAt: doc.created_at,
            staffComment: doc.review_notes ?? undefined,
            reviewedBy: doc.reviewed_by ?? undefined, // staff id, see data.staff
        };
    });
}

export const getChecklistItem = (data, itemId) =>
    getChecklist(data).find((item) => item.id === itemId);

// The client uploaded (or replaced) this item's PDF: it goes to the case team for review.
export async function uploadDocument(itemId, file) {
    const { profile } = currentData();
    const id = newId();
    const path = `${profile.id}/${itemId}/${id}.pdf`;
    const doc = {
        id,
        slug: itemId,
        file_name: file.name,
        file_size: file.size,
        storage_path: path,
        status: "submitted",
        review_notes: null,
        created_at: new Date().toISOString(),
    };
    return mutate(
        (data) => ({ ...data, documents: [...data.documents, doc] }),
        async () => {
            const db = supabase();
            const uploaded = await db.storage
                .from("documents")
                .upload(path, file, { contentType: "application/pdf" });
            if (uploaded.error) return uploaded;
            return db.from("documents").insert({
                id,
                client_id: profile.id,
                slug: itemId,
                file_name: file.name,
                file_size: file.size,
                storage_path: path,
            });
        },
    );
}
