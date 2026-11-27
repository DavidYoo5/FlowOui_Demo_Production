// Run: node --test src/lib/intake.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    getCategoryStatus,
    getIntakeProgress,
    getMissingFields,
    getNextIncompleteStep,
    getStepStatus,
    isFieldDisabled,
    parseStepForm,
} from "./intake.js";

const form = (entries) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(entries)) data.append(key, value);
    return data;
};

const plainStep = {
    id: "employment",
    fields: [
        { name: "employed", type: "yesNo", required: true },
        {
            name: "employer",
            type: "text",
            required: true,
            dependsOn: { field: "employed", values: ["yes"] },
        },
    ],
};

const gateStep = {
    id: "children",
    gate: { name: "hasChildren" },
    fields: [
        { name: "lastName", type: "text", required: true },
        { name: "middleName", type: "text" },
    ],
};

test("dependsOn opens a field only on a listed value", () => {
    const [, employer] = plainStep.fields;
    assert.equal(isFieldDisabled(employer, { employed: "no" }), true);
    assert.equal(isFieldDisabled(employer, { employed: "yes" }), false);
    assert.equal(isFieldDisabled(plainStep.fields[0], {}), false);
    const either = { dependsOn: { field: ["a", "b"], values: ["yes"] } };
    assert.equal(isFieldDisabled(either, { a: "no", b: "yes" }), false);
});

test("plain step: closed dependsOn fields aren't required", () => {
    assert.deepEqual(getMissingFields(plainStep, form({})), ["employed"]);
    assert.deepEqual(getMissingFields(plainStep, form({ employed: "no" })), []);
    assert.deepEqual(getMissingFields(plainStep, form({ employed: "yes" })), [
        "employer",
    ]);
    assert.deepEqual(
        parseStepForm(plainStep, form({ employed: " yes ", employer: "ACME" })),
        {
            employed: "yes",
            employer: "ACME",
        },
    );
});

test("gate step: Yes/No first, then every started entry must be complete", () => {
    assert.deepEqual(getMissingFields(gateStep, form({})), ["hasChildren"]);
    assert.deepEqual(
        getMissingFields(gateStep, form({ hasChildren: "no" })),
        [],
    );
    // Yes with an empty first entry → that entry's required fields
    assert.deepEqual(
        getMissingFields(
            gateStep,
            form({ hasChildren: "yes", "entry-0-lastName": "" }),
        ),
        ["entry-0-lastName"],
    );
    // entry 0 done, entry 2 (after removing 1) started but incomplete
    const answers = form({
        hasChildren: "yes",
        "entry-0-lastName": "Kim",
        "entry-2-lastName": "",
        "entry-2-middleName": "J",
    });
    assert.deepEqual(getMissingFields(gateStep, answers), ["entry-2-lastName"]);
});

test("gate step parse: blank entries dropped, No keeps none", () => {
    const yes = form({
        hasChildren: "yes",
        "entry-0-lastName": "Kim",
        "entry-3-lastName": "",
        "entry-3-middleName": "",
    });
    assert.deepEqual(parseStepForm(gateStep, yes), {
        hasChildren: "yes",
        entries: [{ lastName: "Kim", middleName: "" }],
    });
    assert.deepEqual(
        parseStepForm(
            gateStep,
            form({ hasChildren: "no", "entry-0-lastName": "Kim" }),
        ),
        {
            hasChildren: "no",
            entries: [],
        },
    );
});

const repeatStep = {
    id: "schooling",
    repeatable: true,
    fields: [{ name: "school", type: "text", required: true }],
};

test("step status: plain step", () => {
    assert.equal(getStepStatus(plainStep, undefined), "not_started");
    assert.equal(
        getStepStatus(plainStep, { employed: "", employer: "" }),
        "not_started",
    );
    assert.equal(
        getStepStatus(plainStep, { employed: "no", employer: "" }),
        "complete",
    ); // employer closed
    assert.equal(
        getStepStatus(plainStep, { employed: "yes", employer: "" }),
        "in_progress",
    );
    assert.equal(
        getStepStatus(plainStep, { employed: "yes", employer: "ACME" }),
        "complete",
    );
});

test("step status: gate and repeatable steps", () => {
    assert.equal(
        getStepStatus(gateStep, { hasChildren: "", entries: [] }),
        "not_started",
    );
    assert.equal(
        getStepStatus(gateStep, { hasChildren: "no", entries: [] }),
        "complete",
    );
    assert.equal(
        getStepStatus(gateStep, { hasChildren: "yes", entries: [] }),
        "in_progress",
    );
    const kids = [
        { lastName: "Kim", middleName: "" },
        { lastName: "", middleName: "J" },
    ];
    assert.equal(
        getStepStatus(gateStep, { hasChildren: "yes", entries: kids }),
        "in_progress",
    );
    assert.equal(
        getStepStatus(gateStep, {
            hasChildren: "yes",
            entries: kids.slice(0, 1),
        }),
        "complete",
    );
    assert.equal(getStepStatus(repeatStep, { entries: [] }), "not_started");
    assert.equal(
        getStepStatus(repeatStep, { entries: [{ school: "UBC" }] }),
        "complete",
    );
});

test("intake progress over the real step data", () => {
    assert.deepEqual(getIntakeProgress({}), {
        doneSteps: 0,
        totalSteps: 25,
        percent: 0,
        completeCategories: 0,
        totalCategories: 8,
    });
    assert.equal(getNextIncompleteStep({}).id, "legal-identity");

    const answers = {
        "legal-identity": {
            lastName: "Kim",
            firstName: "Alice",
            citizenship: "Canada",
        },
        children: { hasChildren: "no", entries: [] },
    };
    const progress = getIntakeProgress(answers);
    assert.equal(progress.doneSteps, 2);
    assert.equal(progress.percent, 8); // 2 of 25
    assert.equal(getNextIncompleteStep(answers).id, "birth-physical");
    assert.equal(getCategoryStatus("personal", answers), "in_progress");
    assert.equal(getCategoryStatus("travel", answers), "not_started");
});
