import type { NextConfig } from "next";

// Profile pictures are served from the Supabase project's public "avatars" bucket.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
    : undefined;

const nextConfig: NextConfig = {
    reactCompiler: true,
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
