// A small PDF writer on top of PDFKit, shared by the case summary and the Client Intake Form (CIF).
// Server only. PDFKit keeps only the characters used from each font, so files stay small.
// Fonts are in assets/fonts: Latin, plus Korean (which also covers kana and common Chinese characters).
import { readFile } from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import * as fontkit from "fontkit";

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const FONT_FILES = {
    regular: "NotoSans-Regular.ttf",
    bold: "NotoSans-Bold.ttf",
    cjk: "NotoSansKR-Regular.ttf",
};
// Read once per server: { name: { bytes, coverage (fontkit font, to ask which characters it has) } }
let fontsPromise;
function loadFonts() {
    fontsPromise ??= Promise.all(
        Object.entries(FONT_FILES).map(async ([name, file]) => {
            const bytes = await readFile(path.join(FONT_DIR, file));
            return [name, { bytes, coverage: fontkit.create(bytes) }];
        }),
    ).then(Object.fromEntries);
    return fontsPromise;
}

export const COLORS = {
    navy: "#13293d",
    muted: "#5b7283",
    blue: "#006494",
    line: "#e8f1f2",
    border: "#b9c9d3",
    tint: "#f2f7f8",
};

// A page-flowing writer: headings, wrapped text and label/value rows, on US Letter pages.
// Text the Latin font can't draw (Korean, kana, Chinese) switches to the Korean font run by run;
// a character no font has becomes "?".
//   title         the PDF's title (shown in the viewer's title bar)
//   runningHeader text at the top of every page after the first, e.g. "Client Intake Form · FO-…"
//   footer        text at the bottom left of every page; "Page N of M" goes on the right
export async function createWriter({ title, runningHeader, footer } = {}) {
    const fonts = await loadFonts();
    const stamped = Boolean(runningHeader || footer);
    const doc = new PDFDocument({
        size: "LETTER",
        margin: 54,
        // Keep every page open until the end, so headers and page numbers can be added last.
        bufferPages: stamped,
        // Start with our own font, so PDFKit never loads its built-in Helvetica files.
        font: path.join(FONT_DIR, FONT_FILES.regular),
        info: { Title: title ?? "FlowOui", Creator: "FlowOui" },
    });
    for (const [name, { bytes }] of Object.entries(fonts))
        doc.registerFont(name, bytes);
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    const ended = new Promise((resolve) => doc.on("end", resolve));

    const left = doc.page.margins.left;
    const width =
        doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom;

    // text → [{ text, font }] runs, picking a font that can draw each character.
    function runs(text, latin) {
        const out = [];
        for (const char of String(text ?? "")) {
            const code = char.codePointAt(0);
            const ok = (name) =>
                fonts[name].coverage.hasGlyphForCodePoint(code);
            const font =
                /\s/.test(char) || ok(latin)
                    ? latin
                    : ok("cjk")
                      ? "cjk"
                      : latin;
            const drawn =
                font === latin && !/\s/.test(char) && !ok(latin) ? "?" : char;
            const last = out.at(-1);
            if (last?.font === font) last.text += drawn;
            else out.push({ text: drawn, font });
        }
        return out;
    }

    // Starts a new page when `needed` points won't fit on this one.
    const ensure = (needed) => {
        if (doc.y + needed > bottom()) doc.addPage();
    };

    // Writes text at (x, y), wrapped to `boxWidth`, switching fonts mid-line where needed.
    // Leaves doc.y just below the text.
    function draw(
        value,
        {
            x,
            y,
            boxWidth,
            fontSize = 10,
            latin = "regular",
            color = COLORS.navy,
        },
    ) {
        const parts = runs(value, latin);
        if (!parts.length) return;
        doc.fillColor(color).fontSize(fontSize);
        parts.forEach((part, index) => {
            doc.font(part.font);
            const options = {
                width: boxWidth,
                lineGap: 2,
                continued: index < parts.length - 1,
            };
            if (index === 0) doc.text(part.text, x, y, options);
            else doc.text(part.text, options);
        });
    }

    // How tall `value` will be when wrapped to `boxWidth`.
    const height = (value, fontSize, boxWidth, latin = "regular") =>
        doc
            .font(latin)
            .fontSize(fontSize)
            .heightOfString(String(value ?? "") || " ", {
                width: boxWidth,
                lineGap: 2,
            });

    // Wrapped text, moving down the page.
    function text(
        value,
        {
            fontSize = 10,
            isBold = false,
            color = COLORS.navy,
            indent = 0,
            gap = 4,
        } = {},
    ) {
        ensure(Math.min(height(value, fontSize, width - indent), fontSize * 4));
        draw(value, {
            x: left + indent,
            y: doc.y,
            boxWidth: width - indent,
            fontSize,
            latin: isBold ? "bold" : "regular",
            color,
        });
        doc.x = left;
        doc.y += gap;
    }

    function rule() {
        ensure(14);
        doc.y += 4;
        doc.moveTo(left, doc.y)
            .lineTo(left + width, doc.y)
            .lineWidth(1)
            .strokeColor(COLORS.line)
            .stroke();
        doc.y += 8;
    }

    // "Label   value": label in a fixed column, value wrapped beside it.
    function row(label, value, { indent = 0 } = {}) {
        const labelWidth = 150;
        const fontSize = 10;
        const shown = value || "—";
        ensure(
            Math.max(
                height(label, fontSize, labelWidth - 8 - indent),
                height(shown, fontSize, width - labelWidth),
            ),
        );
        const top = doc.y;
        draw(label, {
            x: left + indent,
            y: top,
            boxWidth: labelWidth - 8 - indent,
            fontSize,
            color: COLORS.muted,
        });
        const afterLabel = doc.y;
        draw(shown, {
            x: left + labelWidth,
            y: top,
            boxWidth: width - labelWidth,
            fontSize,
        });
        doc.x = left;
        doc.y = Math.max(afterLabel, doc.y) + 3;
    }

    function heading(value, fontSize = 15) {
        ensure(fontSize * 3);
        doc.y += 8;
        text(value, { fontSize, isBold: true, gap: 6 });
    }

    function newPage() {
        doc.addPage();
    }

    // Running header (pages 2+) and footer with page numbers, drawn on every page at the end.
    function stamp() {
        const { start, count } = doc.bufferedPageRange();
        for (let index = start; index < start + count; index++) {
            doc.switchToPage(index);
            const margins = doc.page.margins;
            // Drawing in the margins: let PDFKit write there without starting a new page.
            doc.page.margins = { ...margins, top: 0, bottom: 0 };
            if (runningHeader && index > start) {
                draw(runningHeader, {
                    x: left,
                    y: 26,
                    boxWidth: width,
                    fontSize: 8,
                    color: COLORS.muted,
                });
                doc.moveTo(left, 40)
                    .lineTo(left + width, 40)
                    .lineWidth(0.75)
                    .strokeColor(COLORS.line)
                    .stroke();
            }
            const footerY = doc.page.height - 36;
            if (footer)
                draw(footer, {
                    x: left,
                    y: footerY,
                    boxWidth: width - 80,
                    fontSize: 8,
                    color: COLORS.muted,
                });
            doc.font("regular")
                .fontSize(8)
                .fillColor(COLORS.muted)
                .text(`Page ${index - start + 1} of ${count}`, left, footerY, {
                    width,
                    align: "right",
                    lineBreak: false,
                });
            doc.page.margins = margins;
        }
    }

    async function finish() {
        if (stamped) stamp();
        doc.end();
        await ended;
        return new Uint8Array(Buffer.concat(chunks));
    }

    return {
        doc,
        left,
        width,
        ensure,
        draw,
        height,
        text,
        row,
        rule,
        heading,
        newPage,
        finish,
    };
}
