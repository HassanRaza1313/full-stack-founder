import { createRequire } from "node:module";
import type { NextConfig } from "next";

// The content security policy starts with the rules that can't break a page; limiting scripts needs per-request nonces
// with Next.js, a change for when the app is live. HSTS only counts over HTTPS, so local http is unaffected.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// Tailwind v4 runs through a Turbopack loader in current create-next-app (no PostCSS config). This file replaces the
// one create-next-app writes, so it keeps that loader whenever it's installed; without it, no styles reach the page.
const hasTailwindLoader = (() => {
  try {
    createRequire(`${process.cwd()}/`).resolve("@tailwindcss/turbopack");
    return true;
  } catch {
    return false;
  }
})();

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/shared"],
  poweredByHeader: false,
  // No dev badge: it sits over the page's bottom-left corner in every screenshot the design critique and QA look at.
  devIndicators: false,
  ...(hasTailwindLoader && {
    turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  }),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
