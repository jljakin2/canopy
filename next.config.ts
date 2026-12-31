import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js would otherwise write its own rules into AGENTS.md on every
  // `next dev`. That file is the owner's, so both writers are off.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // A transcript of 500,000 characters, the most the database takes, can pass
    // the 1MB a server function accepts by default.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Review is the home page.
  redirects: () => [{ source: "/", destination: "/review", permanent: false }],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
