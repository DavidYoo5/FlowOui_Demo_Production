import type { NextConfig } from "next";

// Profile pictures are served from the Supabase project's public "avatars" bucket.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
    : undefined;

// Security headers on every page.
// Content-Security-Policy: the browser only loads code, styles and fonts from this site, and data,
// pictures and the PDF previews from this Supabase project; nothing else. No other site may show
// FlowOui inside a frame (stops click-tricks), and forms only post back to this site.
// (Next.js needs inline scripts without nonces; dev mode also needs eval for fast refresh.)
const supabaseOrigin = supabaseHost ? `https://${supabaseHost}` : "";
const isDev = process.env.NODE_ENV === "development";
const contentSecurityPolicy = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${supabaseOrigin}`,
    "font-src 'self'",
    `connect-src 'self' ${supabaseOrigin} ${supabaseHost ? `wss://${supabaseHost}` : ""}`,
    `frame-src ${supabaseOrigin || "'none'"}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
]
    .map((rule) => rule.replace(/\s+/g, " ").trim())
    .join("; ");

const securityHeaders = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy },
    // Older browsers that don't read frame-ancestors
    { key: "X-Frame-Options", value: "DENY" },
    // Don't guess file types (an upload is never run as a page or script)
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Other sites only see "flowoui…" when someone follows a link, never the full page address
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // No camera, microphone, location or payment access for this site
    {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    // Always use HTTPS for two years, subdomains included
    {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains",
    },
];

const nextConfig: NextConfig = {
    reactCompiler: true,
    async headers() {
        return [{ source: "/(.*)", headers: securityHeaders }];
    },
    // Don't tell visitors which framework the site runs on
    poweredByHeader: false,
    // PDFKit (case package PDFs) loads its own files at runtime: keep it a normal Node package.
    serverExternalPackages: ["pdfkit", "fontkit"],
    // The case package PDFs are written with these fonts (src/lib/case-package.js reads them from
    // disk), so make sure they ship with the server code when deployed.
    outputFileTracingIncludes: {
        "/staff/clients/[clientId]/package": ["./assets/fonts/**"],
        "/staff/clients/[clientId]/intake-pdf": ["./assets/fonts/**"],
    },
    images: {
        remotePatterns: supabaseHost
            ? [
                  {
                      protocol: "https",
                      hostname: supabaseHost,
                      pathname: "/storage/v1/object/public/avatars/**",
                  },
              ]
            : [],
    },
};

export default nextConfig;
