import { test } from "node:test";
import assert from "node:assert/strict";
import { combineDate, formatTypedDate, splitDate } from "./dates.js";

test("formatTypedDate adds the dashes and keeps the year to four digits", () => {
    assert.equal(formatTypedDate("20300515"), "2030-05-15");
    assert.equal(formatTypedDate("2030"), "2030");
    assert.equal(formatTypedDate("20300"), "2030-0");
    assert.equal(formatTypedDate("203005159999"), "2030-05-15"); // extra digits dropped
    assert.equal(formatTypedDate("2030-05-15"), "2030-05-15"); // already tidy: unchanged
});

test("formatTypedDate follows typed separators and pads single digits", () => {
    assert.equal(formatTypedDate("2030-5-15"), "2030-05-15");
    assert.equal(formatTypedDate("2030/05/15"), "2030-05-15");
    assert.equal(formatTypedDate("2030 / 05 / 15"), "2030-05-15");
    assert.equal(formatTypedDate("2030.1.2"), "2030-01-2");
});

test("formatTypedDate knows a month starting 2-9 or a day starting 4-9 is one digit", () => {
    assert.equal(formatTypedDate("2030515"), "2030-05-15");
    assert.equal(formatTypedDate("2030127"), "2030-12-07");
    assert.equal(formatTypedDate("2030023"), "2030-02-3"); // could still be 30 or 31
    assert.equal(formatTypedDate("20301"), "2030-1"); // could still be 10, 11 or 12
});

test("formatTypedDate ignores letters and handles month fields", () => {
    assert.equal(formatTypedDate("2a0b3c0"), "2030");
    assert.equal(formatTypedDate("202003", { withDay: false }), "2020-03");
    assert.equal(formatTypedDate("2020031", { withDay: false }), "2020-03");
});

test("splitDate splits saved dates and handles empty values", () => {
    assert.deepEqual(splitDate("2030-05-15"), {
        year: "2030",
        month: "05",
        day: "15",
    });
    assert.deepEqual(splitDate(undefined), { year: "", month: "", day: "" });
});

test("a full, real date is ok", () => {
    assert.deepEqual(combineDate(splitDate("2030-05-07")), {
        value: "2030-05-07",
        state: "ok",
    });
    assert.equal(combineDate(splitDate("2024-02-29")).state, "ok"); // leap year
});

test("nothing typed is empty; part of a date is incomplete", () => {
    assert.equal(combineDate(splitDate("")).state, "empty");
    assert.equal(combineDate(splitDate("2030-05")).state, "incomplete");
    assert.equal(combineDate(splitDate("2030-05-1")).state, "incomplete");
    assert.equal(combineDate(splitDate("203")).state, "incomplete");
});

test("dates that don't exist or are out of range are invalid, with a reason", () => {
    const feb30 = combineDate(splitDate("2023-02-30"));
    assert.equal(feb30.state, "invalid");
    assert.match(feb30.message, /doesn't exist/);
    assert.equal(combineDate(splitDate("2023-13-01")).state, "invalid");
    assert.match(combineDate(splitDate("1850-01-01")).message, /1900/);
    assert.match(
        combineDate(splitDate("2030-01-01"), { max: "2026-11-25" }).message,
        /future/,
    );
});

test("month fields need only a year and month", () => {
    assert.deepEqual(combineDate(splitDate("2020-03"), { withDay: false }), {
        value: "2020-03",
        state: "ok",
    });
    assert.equal(
        combineDate(splitDate("2020"), { withDay: false }).state,
        "incomplete",
    );
});
