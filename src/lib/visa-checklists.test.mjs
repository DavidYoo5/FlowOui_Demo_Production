// Run: node --test src/lib/visa-checklists.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    CHECKLIST_BY_VISA,
    DOCUMENTS,
    checklistFor,
    findChecklistItem,
} from "../data/checklist-items.js";
import { VISA_TYPES } from "./visa-types.js";

const ids = (visa) => checklistFor(visa).map((item) => item.id);

test("every visa type has a document list, and every document in it exists", () => {
    for (const { value } of VISA_TYPES) {
        assert.ok(CHECKLIST_BY_VISA[value], `${value} has no list`);
        for (const item of checklistFor(value)) {
            assert.ok(
                DOCUMENTS[item.id],
                `${value}: unknown document ${item.id}`,
            );
            assert.ok(
                item.label && item.hint,
                `${value}: ${item.id} needs a label and hint`,
            );
        }
        assert.equal(
            new Set(ids(value)).size,
            ids(value).length,
            `${value} lists a document twice`,
        );
    }
});

test("lists differ by visa type", () => {
    assert.ok(ids("study_permit").includes("letter-of-acceptance"));
    assert.ok(!ids("work_permit").includes("letter-of-acceptance"));
    assert.ok(ids("work_permit").includes("job-offer"));
    assert.ok(ids("visitor_visa").includes("travel-itinerary"));
    assert.ok(ids("super_visa").includes("medical-insurance"));
    assert.ok(ids("express_entry").includes("eca"));
    assert.ok(ids("citizenship").includes("physical-presence"));
    assert.ok(!ids("citizenship").includes("proof-of-funds"));
});

test("no visa type yet: the core documents", () => {
    assert.deepEqual(ids(undefined), [
        "passport",
        "digital-photo",
        "identity-documents",
        "proof-of-funds",
        "police-certificate",
        "medical-exam",
    ]);
});

test("If applicable documents and per-visa wording", () => {
    const study = checklistFor("study_permit");
    assert.equal(study.find((i) => i.id === "caq").optional, true);
    assert.equal(
        study.find((i) => i.id === "letter-of-acceptance").optional,
        false,
    );
    const photo = checklistFor("citizenship").find(
        (i) => i.id === "digital-photo",
    );
    assert.equal(photo.label, "Citizenship Photos");
    // The general details stay the same for lookups.
    assert.equal(findChecklistItem("digital-photo").label, "Digital Photo");
});
