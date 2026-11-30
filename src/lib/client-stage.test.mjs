import { test } from "node:test";
import assert from "node:assert/strict";
import { clientStage } from "./client-stage.js";

const reviewed = {
    status: "reviewed",
    submitted_at: "2026-11-01T10:00:00Z",
    intake_reviewed_at: "2026-11-02T10:00:00Z",
};
const approvedItems = [{ status: "approved" }, { status: "optional" }];
const docs = [
    { created_at: "2026-11-03T10:00:00Z", reviewed_at: "2026-11-04T10:00:00Z" },
];
const stage = (args) => clientStage({ visaType: "study_permit", ...args }).id;

test("earlier stages are unchanged", () => {
    assert.equal(stage({ invited: true }), "invited");
    assert.equal(stage({}), "not_set_up");
    assert.equal(stage({ application: { status: "draft" } }), "not_started");
    assert.equal(
        stage({ application: { status: "draft", intake_saved_at: "x" } }),
        "in_progress",
    );
    assert.equal(
        stage({ application: { status: "submitted", submitted_at: "x" } }),
        "awaiting_review",
    );
    assert.equal(
        stage({ application: { status: "changes_required" } }),
        "changes_requested",
    );
});

test("intake reviewed but documents not all approved stays Intake reviewed", () => {
    for (const status of ["required", "submitted", "changes_required"])
        assert.equal(
            stage({
                application: reviewed,
                items: [{ status: "approved" }, { status }],
                documents: docs,
            }),
            "reviewed",
        );
});

test("no visa type yet stays Intake reviewed", () => {
    assert.equal(
        clientStage({ application: reviewed, items: approvedItems }).id,
        "reviewed",
    );
});

test("everything approved waits for an RCIC", () => {
    assert.equal(
        stage({ application: reviewed, items: approvedItems, documents: docs }),
        "rcic_review",
    );
});

test("RCIC approval makes it Ready for packaging", () => {
    assert.equal(
        stage({
            application: {
                ...reviewed,
                rcic_approved_at: "2026-11-05T10:00:00Z",
            },
            items: approvedItems,
            documents: docs,
        }),
        "ready_for_packaging",
    );
});

test("a document uploaded or reviewed after the approval needs the RCIC again", () => {
    const application = {
        ...reviewed,
        rcic_approved_at: "2026-11-05T10:00:00Z",
    };
    const later = [
        ...docs,
        {
            created_at: "2026-11-06T10:00:00Z",
            reviewed_at: "2026-11-07T10:00:00Z",
        },
    ];
    assert.equal(
        stage({ application, items: approvedItems, documents: later }),
        "rcic_review",
    );
});

test("an intake reviewed again after the approval needs the RCIC again", () => {
    assert.equal(
        stage({
            application: {
                ...reviewed,
                rcic_approved_at: "2026-11-05T10:00:00Z",
                intake_reviewed_at: "2026-11-08T10:00:00Z",
            },
            items: approvedItems,
            documents: docs,
        }),
        "rcic_review",
    );
});
