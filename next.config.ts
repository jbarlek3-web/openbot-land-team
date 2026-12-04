import type { NextConfig } from "next";

/**
 * Turbopack is disabled in the npm scripts (`next dev/build --webpack`): on Windows
 * accounts without symlink privilege it fails to create junction points under .next.
 * Remove the flag to use Turbopack where that privilege exists.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@prisma/client"],
  outputFileTracingRoot: process.cwd(),
  agentRules: false,
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
  },
};

export default nextConfig;
