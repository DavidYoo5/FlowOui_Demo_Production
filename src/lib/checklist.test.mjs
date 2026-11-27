// Run: node --test src/lib/checklist.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    CHECKLIST_TABS,
    formatFileSize,
    getChecklistSummary,
    validateUploadFile,
} from "./checklist.js";

const items = (...statuses) =>
    statuses.map((status, i) => ({ id: `doc-${i}`, status }));

test("summary: nothing uploaded, partway, all approved", () => {
    const fresh = getChecklistSummary(items("required", "required"));
    assert.equal(fresh.status, "not_started");
    assert.equal(fresh.summary, "2 required");

    const partway = getChecklistSummary(
        items(
            "changes_required",
            "approved",
            "required",
            "submitted",
            "under_review",
        ),
    );
    assert.equal(partway.status, "in_progress");
    assert.equal(
        partway.summary,
        "1 needs changes · 1 required · 2 awaiting review",
    );
    assert.equal(partway.completed, 1);
    assert.equal(partway.percent, 20);

    const done = getChecklistSummary(items("approved", "approved"));
    assert.equal(done.status, "complete");
    assert.equal(done.summary, "All 2 documents approved");
});

test("tabs split items by whose turn it is ('If applicable' ones only under All)", () => {
    const list = items(
        "required",
        "changes_required",
        "submitted",
        "under_review",
        "approved",
        "optional",
    );
    const counts = Object.fromEntries(
        CHECKLIST_TABS.map((tab) => [tab.id, list.filter(tab.matches).length]),
    );
    assert.deepEqual(counts, { all: 6, mine: 2, review: 2, done: 1 });
});

test("upload rules: PDF only, not empty, up to 4 MB", () => {
    const pdf = (size, name = "scan.pdf", type = "application/pdf") => ({
        name,
        size,
        type,
    });
    assert.equal(validateUploadFile(pdf(1000)), undefined);
    assert.equal(validateUploadFile(pdf(1000, "SCAN.PDF", "")), undefined); // no type, .pdf name
    assert.match(
        validateUploadFile(pdf(1000, "photo.jpg", "image/jpeg")),
        /Only PDF/,
    );
    assert.match(validateUploadFile(pdf(0)), /empty/);
    assert.match(validateUploadFile(pdf(5 * 1024 * 1024)), /larger than 4 MB/);
    assert.equal(formatFileSize(2.4 * 1024 * 1024), "2.4 MB");
    assert.equal(formatFileSize(180 * 1024), "180 KB");
});

test("'If applicable' documents never hold the checklist back", () => {
    const done = getChecklistSummary(items("approved", "approved", "optional"));
    assert.equal(done.status, "complete");
    assert.equal(done.total, 2);
    assert.equal(done.percent, 100);
    // Once uploaded, an optional document counts like any other.
    const uploaded = getChecklistSummary(items("approved", "submitted"));
    assert.equal(uploaded.status, "in_progress");
    assert.equal(uploaded.total, 2);
});
