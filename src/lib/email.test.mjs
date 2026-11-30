import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { notificationEmail, sendEmail } from "./email.js";

const realFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = realFetch;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
});

test("without RESEND_API_KEY nothing is sent", async () => {
    let called = false;
    globalThis.fetch = async () => {
        called = true;
    };
    const result = await sendEmail({
        to: "a@example.com",
        subject: "Hi",
        html: "",
        text: "",
    });
    assert.equal(called, false);
    assert.ok(result.skipped);
});

test("sends one request to Resend with the key, sender and message", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "FlowOui <updates@example.com>";
    let request;
    globalThis.fetch = async (url, options) => {
        request = { url, ...options, body: JSON.parse(options.body) };
        return { ok: true, text: async () => "" };
    };
    const result = await sendEmail({
        to: "maya@example.com",
        subject: "FlowOui: Passport approved",
        html: "<p>hi</p>",
        text: "hi",
    });
    assert.deepEqual(result, { sent: true });
    assert.equal(request.url, "https://api.resend.com/emails");
    assert.equal(request.headers.Authorization, "Bearer re_test");
    assert.deepEqual(request.body, {
        from: "FlowOui <updates@example.com>",
        to: "maya@example.com",
        subject: "FlowOui: Passport approved",
        html: "<p>hi</p>",
        text: "hi",
    });
});

test("a Resend error is reported, not thrown", async () => {
    process.env.RESEND_API_KEY = "re_test";
    globalThis.fetch = async () => ({
        ok: false,
        status: 403,
        text: async () => "forbidden",
    });
    const original = console.error;
    console.error = () => {};
    const result = await sendEmail({
        to: "a@example.com",
        subject: "x",
        html: "",
        text: "",
    });
    console.error = original;
    assert.ok(result.error.includes("403"));
});

test("the email escapes what people wrote, so it can't add markup", () => {
    const { html, text } = notificationEmail({
        firstName: "Maya",
        heading: "Passport <b>needs</b> changes",
        message: 'Please re-upload. <script>alert("x")</script>',
        buttonLabel: "Open FlowOui",
        url: "https://app.example.com/client/checklist/passport",
    });
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(html.includes("Passport &lt;b&gt;needs&lt;/b&gt; changes"));
    assert.ok(
        html.includes(
            'href="https://app.example.com/client/checklist/passport"',
        ),
    );
    assert.ok(
        text.includes(
            "Open FlowOui: https://app.example.com/client/checklist/passport",
        ),
    );
});
