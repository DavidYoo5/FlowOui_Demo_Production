// Response headers for a file download, with a name that works in every browser
// (an ASCII fallback plus the real name, which may have accents or Korean characters).
export function downloadHeaders(fileName, contentType) {
    const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
    return {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
    };
}
