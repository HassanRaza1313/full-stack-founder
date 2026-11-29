import { createRequire } from "node:module";
import type { NextConfig } from "next";

// A content security policy needs per-request nonces with Next.js, so /deploy adds it.
const securityHeaders = [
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
  ...(hasTailwindLoader && {
    turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  }),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
