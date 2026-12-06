import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Exposes Cloudflare bindings (wrangler.jsonc) during `next dev`.
// No-op outside development; local dev still uses the SQLite file (see
// src/server/db.ts).
initOpenNextCloudflareForDev();

/**
 * Turbopack is disabled in the npm scripts (`next dev/build --webpack`): on Windows
 * accounts without symlink privilege it fails to create junction points under .next.
 * Remove the flag to use Turbopack where that privilege exists.
 */

// React fast refresh needs eval in development; production keeps script-src strict.
// 'wasm-unsafe-eval' lets the /office Meshopt decoder compile its WebAssembly;
// it does not allow JavaScript eval.
const scriptSrc =
  process.env.NODE_ENV === "production"
    ? "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'";

const contentSecurityPolicy = [
  "default-src 'self'",
  scriptSrc,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // Grok Voice WebSocket + client-secret token exchange (Phase 3).
  // blob: lets GLTFLoader decode the office model's embedded textures.
  "connect-src 'self' blob: https://api.x.ai wss://api.x.ai",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // OpenNext Prisma-on-Workers requirement: both the client and the
  // generated .prisma/client must stay external so they are bundled for
  // the workerd runtime.
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  outputFileTracingRoot: process.cwd(),
  agentRules: false,
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
    // OneDrive's sync filter intermittently returns EPERM when several workers
    // mkdir under .next at once; one worker keeps production builds reliable.
    cpus: 1,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The Armory walkthrough is framed same-origin by /office/susquehanna.
        source: "/susquehanna/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy.replace("frame-ancestors 'none'", "frame-ancestors 'self'"),
          },
        ],
      },
      {
        // The service worker must not be served from a stale HTTP cache.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
