// The Client Intake Form (CIF) as a filled-in, form-style PDF: numbered parts and questions,
// boxed answers, Yes/No checkboxes, and a declaration with signature lines at the end.
// Built from the client's intake answers (data from loadCase in case-package.js). Server only.
import { INTAKE_CATEGORIES } from "../data/intake-steps.js";
import { formatDay } from "./format";
import { getCategorySteps, hasEntries, isFieldDisabled } from "./intake.js";
import { COLORS, createWriter } from "./pdf-writer.js";
import { visaTypeLabel } from "./visa-types.js";

const PAD = 5; // inside a box
const GAP = 6; // between boxes
const LABEL_SIZE = 7.5;
const VALUE_SIZE = 10;
const MIN_VALUE = 13; // an empty box is still tall enough to write in by hand

export async function buildCifPdf(caseData, { preparedBy } = {}) {
    const { client, application, answers, staffNames } = caseData;
    const name = client.full_name || client.email;
    const ref = client.application_ref ?? "";
    const w = await createWriter({
        title: `${name} · Client Intake Form (CIF)`,
        runningHeader: `Client Intake Form (CIF) · ${ref} · ${name}`,
        footer: "Confidential: contains personal information. FlowOui",
    });
    const { doc, left, width } = w;
    const half = (width - GAP) / 2;

    // ---- Boxes ----------------------------------------------------------------------------

    // Height of one answer box: small label on top, the answer (or Yes/No checkboxes) under it.
    const boxHeight = (box, boxWidth) => {
        const inner = boxWidth - PAD * 2;
        const label = w.height(box.label, LABEL_SIZE, inner);
        const value =
            box.kind === "yesNo"
                ? MIN_VALUE
                : Math.max(
                      MIN_VALUE,
                      box.value ? w.height(box.value, VALUE_SIZE, inner) : 0,
                  ) + (box.kind === "signature" ? 22 : 0);
        return PAD + label + 2 + value + PAD;
    };

    function checkbox(x, y, label, ticked) {
        doc.lineWidth(0.75)
            .strokeColor(COLORS.navy)
            .rect(x, y + 1, 9, 9)
            .stroke();
        if (ticked)
            doc.lineWidth(1.4)
                .strokeColor(COLORS.blue)
                .moveTo(x + 2, y + 5.5)
                .lineTo(x + 4, y + 8)
                .lineTo(x + 7.5, y + 2.5)
                .stroke();
        w.draw(label, { x: x + 13, y: y + 0.5, boxWidth: 40, fontSize: 9 });
    }

    function drawBox(box, x, y, boxWidth, boxHeightPt) {
        doc.lineWidth(0.75)
            .strokeColor(COLORS.border)
            .roundedRect(x, y, boxWidth, boxHeightPt, 3)
            .stroke();
        const inner = boxWidth - PAD * 2;
        w.draw(box.label, {
            x: x + PAD,
            y: y + PAD,
            boxWidth: inner,
            fontSize: LABEL_SIZE,
            color: COLORS.muted,
        });
        const valueY = y + PAD + w.height(box.label, LABEL_SIZE, inner) + 2;
        if (box.kind === "yesNo") {
            checkbox(x + PAD, valueY, "Yes", box.value === "yes");
            checkbox(x + PAD + 50, valueY, "No", box.value === "no");
        } else if (box.value) {
            w.draw(box.value, {
                x: x + PAD,
                y: valueY,
                boxWidth: inner,
                fontSize: VALUE_SIZE,
            });
        }
    }

    // Lays boxes out two per row (full-width ones on their own row), moving down the page.
    function grid(boxes) {
        const rows = [];
        for (const box of boxes) {
            const last = rows.at(-1);
            if (!box.full && last?.length === 1 && !last[0].full)
                last.push(box);
            else rows.push([box]);
        }
        for (const row of rows) {
            const widths =
                row.length === 2 ? [half, half] : [row[0].full ? width : half];
            const rowHeight = Math.max(
                ...row.map((box, i) => boxHeight(box, widths[i])),
            );
            w.ensure(rowHeight + GAP);
            const top = doc.y;
            row.forEach((box, i) =>
                drawBox(
                    box,
                    left + i * (half + GAP),
                    top,
                    widths[i],
                    rowHeight,
                ),
            );
            doc.x = left;
            doc.y = top + rowHeight + GAP;
        }
    }

    const fieldBox = (field, values) => ({
        label: field.label,
        value: values[field.name] ?? "",
        kind: field.type === "yesNo" ? "yesNo" : "text",
        full: field.type === "textarea",
    });
    const fieldBoxes = (fields, values) =>
        fields
            // Questions the client's answers closed (e.g. spouse details when Single) are left out.
            .filter((field) => !isFieldDisabled(field, values))
            .map((field) => fieldBox(field, values));

    // ---- Headings -------------------------------------------------------------------------

    function partHeading(number, label) {
        w.ensure(80); // never leave a part title alone at the bottom of a page
        doc.y += 6;
        const top = doc.y;
        doc.roundedRect(left, top, width, 22, 3).fill(COLORS.navy);
        w.draw(`PART ${number}  ·  ${label.toUpperCase()}`, {
            x: left + 8,
            y: top + 5.5,
            boxWidth: width - 16,
            fontSize: 9.5,
            latin: "bold",
            color: "#ffffff",
        });
        doc.x = left;
        doc.y = top + 22 + 10;
    }

    function questionHeading(number, title) {
        w.ensure(90); // the heading plus its first row of boxes, so a heading never ends a page
        doc.y += 4;
        w.draw(`${number}  ${title}`, {
            x: left,
            y: doc.y,
            boxWidth: width,
            fontSize: 11,
            latin: "bold",
            color: COLORS.blue,
        });
        doc.x = left;
        doc.y += 5;
    }

    function note(value) {
        w.text(value, { fontSize: 8.5, color: COLORS.muted, gap: 6 });
    }

    // ---- Page 1: title and the client's details --------------------------------------------

    w.text("FlowOui", {
        fontSize: 10,
        isBold: true,
        color: COLORS.blue,
        gap: 2,
    });
    w.text("Client Intake Form (CIF)", { fontSize: 22, isBold: true, gap: 2 });
    note(
        "Completed online by the client in FlowOui. Questions that don't apply to the client's answers are left out.",
    );
    doc.y += 4;
    grid([
        { label: "Client name", value: name, full: true },
        { label: "Application number", value: ref },
        { label: "Visa type", value: visaTypeLabel(client.visa_type) },
        { label: "Email", value: client.email },
        { label: "Phone", value: client.phone },
        {
            label: "Intake submitted",
            value: application?.submitted_at
                ? formatDay(application.submitted_at)
                : "Not submitted yet",
        },
        {
            label: "Form prepared",
            value: `${formatDay(new Date().toISOString())}${preparedBy ? ` by ${preparedBy}` : ""}`,
        },
    ]);

    // ---- Parts 1–8: the intake sections ----------------------------------------------------

    INTAKE_CATEGORIES.forEach((category, partIndex) => {
        const part = partIndex + 1;
        partHeading(part, category.label);
        getCategorySteps(category.id).forEach((step, stepIndex) => {
            const answer = answers[step.id] ?? {};
            questionHeading(`${part}.${stepIndex + 1}`, step.title);
            if (!hasEntries(step)) {
                grid(fieldBoxes(step.fields, answer));
                return;
            }
            if (step.gate)
                grid([
                    {
                        label: step.gate.question,
                        value: answer[step.gate.name] ?? "",
                        kind: "yesNo",
                        full: true,
                    },
                ]);
            if (step.gate && answer[step.gate.name] !== "yes") return;
            const entries = answer.entries ?? [];
            if (!entries.length) {
                note("No entries added.");
                return;
            }
            entries.forEach((entry, index) => {
                w.ensure(40);
                w.text(`Entry ${index + 1} of ${entries.length}`, {
                    fontSize: 8,
                    isBold: true,
                    color: COLORS.muted,
                    gap: 3,
                });
                grid(fieldBoxes(step.fields, entry));
            });
        });
    });

    // ---- Part 9: declaration and signatures ------------------------------------------------

    partHeading(INTAKE_CATEGORIES.length + 1, "Declaration");
    w.text(
        "I declare that the information I have given in this form is truthful, complete and correct. " +
            "I understand that misrepresentation is grounds for refusal under section 40 of the Immigration " +
            "and Refugee Protection Act and can make me inadmissible to Canada for five years.",
        { fontSize: 9.5, gap: 10 },
    );
    const reviewedBy = application?.intake_reviewed_by
        ? staffNames[application.intake_reviewed_by]
        : "";
    w.ensure(170);
    grid([
        { label: "Client name", value: name },
        {
            label: "Submitted electronically",
            value: application?.submitted_at
                ? formatDay(application.submitted_at)
                : "",
        },
        { label: "Client signature", value: "", kind: "signature" },
        { label: "Date (MM/DD/YYYY)", value: "", kind: "signature" },
        { label: "Reviewed by (RCIC)", value: reviewedBy ?? "" },
        {
            label: "Intake reviewed",
            value: application?.intake_reviewed_at
                ? formatDay(application.intake_reviewed_at)
                : "",
        },
        { label: "RCIC signature", value: "", kind: "signature" },
        { label: "Date (MM/DD/YYYY)", value: "", kind: "signature" },
    ]);

    return w.finish();
}
