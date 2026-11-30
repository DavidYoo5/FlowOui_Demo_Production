// AI check of an uploaded document, for staff (table document_scans, supabase/schema.sql).
// SERVER ONLY: reads the PDF and the client's intake with the secret key and calls the Claude API
// (ANTHROPIC_API_KEY in .env.local). Never import this from a "use client" file.
//
// Claude reads the PDF and reports:
//   - problems with the file itself (cropped, blurry, missing pages, wrong document, expired…)
//   - how its details compare with what the client entered in their intake
//   - for a replacement, whether it fixes what staff asked for last time
//   - a draft change request for staff to edit, if anything needs fixing
// Nothing here reaches the client: staff decide what to do with the findings.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { checklistFor, findChecklistItem } from "@/data/checklist-items";
import { INTAKE_CATEGORIES, INTAKE_STEPS } from "@/data/intake-steps";
import { hasEntries, isFieldDisabled } from "@/lib/intake";

export const SCAN_MODEL = "claude-opus-5-5";

// What Claude returns. Every field is required so the page never has to guess.
const ScanResult = z.object({
    documentType: z
        .string()
        .describe(
            "What the document appears to be, e.g. 'Passport photo page'",
        ),
    matchesRequirement: z
        .boolean()
        .describe(
            "Whether this is the kind of document the requirement asks for",
        ),
    summary: z
        .string()
        .describe("One short sentence on the overall result, for staff"),
    issues: z.array(
        z.object({
            title: z
                .string()
                .describe(
                    "Short name of the problem, e.g. 'Possible cropped content'",
                ),
            detail: z
                .string()
                .describe("One or two sentences: what is wrong and where"),
            page: z
                .number()
                .int()
                .nullable()
                .describe(
                    "1-based page number, or null if it applies to the whole file",
                ),
            location: z
                .string()
                .describe(
                    "The part of the page, e.g. 'Expiry date field'; empty if none",
                ),
            severity: z.enum(["high", "medium", "low"]),
        }),
    ),
    comparison: z
        .array(
            z.object({
                field: z.string().describe("e.g. 'Last name', 'Date of birth'"),
                document: z
                    .string()
                    .describe(
                        "The value as printed on the document; empty if unreadable",
                    ),
                intake: z
                    .string()
                    .describe(
                        "The value from the intake; empty if the intake has none",
                    ),
                result: z.enum([
                    "match",
                    "mismatch",
                    "unreadable",
                    "not_in_intake",
                ]),
            }),
        )
        .describe(
            "Identity details on the document checked against the intake",
        ),
    previousRequest: z.object({
        addressed: z.enum(["yes", "partly", "no", "not_applicable"]),
        detail: z
            .string()
            .describe(
                "How this version deals with the earlier change request; empty if none",
            ),
    }),
    draftMessage: z
        .string()
        .describe(
            "If anything must be fixed: a short, polite message to the client saying what is wrong and exactly what to upload instead. Empty if nothing needs fixing.",
        ),
});

const SYSTEM_PROMPT = `You help a Canadian immigration case team (RCICs and case coordinators) review documents their clients upload for visa applications. You check one uploaded PDF before a staff member reviews it. Staff make every decision; your findings are a second pair of eyes, and the client never sees them unless staff choose to send a change request.

Check three things:
1. The file itself. Is it the document the requirement asks for? Is anything cut off at the edges, blurred, too dark, covered by glare, or missing (pages, corners, the back side)? Has an expiry or validity date passed, given today's date? Can every name, number and date be read?
2. The details on it against the client's intake answers: names, date of birth, place of birth, sex, citizenship, document numbers and dates where the intake has them. Spelling differences, swapped day and month, and missing middle names all count as mismatches. Treat a value you cannot read as "unreadable", not as a mismatch.
3. If staff asked for changes to an earlier version, whether this version fixes that.

Only report problems you can see in the file; do not guess. If the document is fine, return no issues and an empty draftMessage. The draftMessage is written to the client: plain, friendly English, two sentences at most, naming the problem and exactly what to upload instead. Never mention AI, scanning or internal review in it.`;

// The client's intake answers as "Section / Step / Field: value" lines, skipping empty answers
// and questions that don't apply.
function intakeAsText(rows) {
    const answers = Object.fromEntries(rows.map((r) => [r.step_id, r.answer]));
    const categoryLabel = Object.fromEntries(
        INTAKE_CATEGORIES.map((c) => [c.id, c.label]),
    );
    const lines = [];
    const addFields = (prefix, fields, values) => {
        for (const field of fields) {
            const value = values?.[field.name];
            if (value == null || value === "" || isFieldDisabled(field, values))
                continue;
            const text = Array.isArray(value)
                ? value.join(", ")
                : String(value);
            lines.push(`${prefix} / ${field.label}: ${text}`);
        }
    };
    for (const step of INTAKE_STEPS) {
        const answer = answers[step.id];
        if (!answer) continue;
        const prefix = `${categoryLabel[step.category] ?? step.category} / ${step.title}`;
        if (!hasEntries(step)) addFields(prefix, step.fields, answer);
        else
            (answer.entries ?? []).forEach((entry, index) =>
                addFields(`${prefix} / Entry ${index + 1}`, step.fields, entry),
            );
    }
    return lines.length
        ? lines.join("\n")
        : "(The client hasn't filled in their intake yet.)";
}

// Everything Claude needs about one document, read with the admin (secret key) client.
async function loadScanInput(admin, documentId) {
    const { data: document } = await admin
        .from("documents")
        .select("id, client_id, slug, file_name, storage_path, created_at")
        .eq("id", documentId)
        .maybeSingle();
    if (!document) throw new ScanError("This document no longer exists.");
    if (!document.storage_path)
        throw new ScanError(
            "This upload was made before files were stored, so there's no file to check.",
        );

    const [client, intake, earlier, file] = await Promise.all([
        admin
            .from("profiles")
            .select("full_name, visa_type")
            .eq("id", document.client_id)
            .maybeSingle()
            .then((r) => r.data),
        admin
            .from("intake_answers")
            .select("step_id, answer")
            .eq("client_id", document.client_id)
            .then((r) => r.data ?? []),
        // The version just before this one of the same requirement, for its change request.
        admin
            .from("documents")
            .select("review_notes, status")
            .eq("client_id", document.client_id)
            .eq("slug", document.slug)
            .lt("created_at", document.created_at)
            .order("created_at", { ascending: false })
            .limit(1)
            .then((r) => r.data?.[0] ?? null),
        admin.storage.from("documents").download(document.storage_path),
    ]);
    if (file.error || !file.data)
        throw new ScanError("We couldn't open the file to check it.");

    const item =
        checklistFor(client?.visa_type).find((i) => i.id === document.slug) ??
        findChecklistItem(document.slug);
    return {
        document,
        pdf: Buffer.from(await file.data.arrayBuffer()).toString("base64"),
        requirement: [
            item?.label ?? document.slug,
            item?.hint,
            ...(item?.provideItems ?? []),
        ]
            .filter(Boolean)
            .join("\n- "),
        intake: intakeAsText(intake),
        previousRequest:
            earlier?.status === "changes_required"
                ? earlier.review_notes
                : null,
        clientName: client?.full_name || "the client",
    };
}

// A problem worth showing staff as it is (anything else gets a generic message).
export class ScanError extends Error {}

// Reads one document with Claude. Returns the parsed ScanResult; throws ScanError on failure.
export async function scanDocument(admin, documentId) {
    if (!process.env.ANTHROPIC_API_KEY)
        throw new ScanError(
            "AI checks are off: add ANTHROPIC_API_KEY to .env.local.",
        );
    const input = await loadScanInput(admin, documentId);
    const today = new Date().toISOString().slice(0, 10);

    const client = new Anthropic();
    let response;
    try {
        response = await client.beta.messages.parse({
            model: SCAN_MODEL,
            max_tokens: 16000,
            // Thinking is always on for this model; effort sets how hard it looks.
            output_config: {
                effort: "high",
                format: betaZodOutputFormat(ScanResult),
            },
            // If the model declines (e.g. a safety classifier misfires on an ID document), the API
            // retries on a suitable fallback model inside the same call.
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            system: SYSTEM_PROMPT,
            messages: [
                {
                    role: "user",
                    content: [
                        {
                            type: "document",
                            title: input.document.file_name,
                            source: {
                                type: "base64",
                                media_type: "application/pdf",
                                data: input.pdf,
                            },
                        },
                        {
                            type: "text",
                            text: [
                                `Today's date: ${today}`,
                                `Client: ${input.clientName}`,
                                `Requirement this file was uploaded for:\n- ${input.requirement}`,
                                input.previousRequest
                                    ? `This replaces an earlier version. Staff asked the client to fix this:\n${input.previousRequest}`
                                    : "This is the first version of this document.",
                                `The client's intake answers:\n${input.intake}`,
                            ].join("\n\n"),
                        },
                    ],
                },
            ],
        });
    } catch (error) {
        if (error instanceof Anthropic.AuthenticationError)
            throw new ScanError(
                "The Anthropic API key in .env.local isn't valid.",
            );
        if (error instanceof Anthropic.RateLimitError)
            throw new ScanError(
                "Too many AI checks at once. Try again in a minute.",
            );
        if (error instanceof Anthropic.APIError) {
            console.error("Document scan failed", error.status, error.message);
            throw new ScanError("The AI check couldn't run. Try again.");
        }
        throw error;
    }

    if (response.stop_reason === "refusal")
        throw new ScanError(
            "The AI couldn't check this document. Review it by hand.",
        );
    if (!response.parsed_output)
        throw new ScanError("The AI check didn't finish. Try again.");
    return {
        result: response.parsed_output,
        model: response.model,
        usage: response.usage,
    };
}
