import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  // Cloudflare Workers currently cannot guarantee Cache Components timers.
  // Keeping this disabled prevents requests from hanging until the Workers
  // watchdog cancels them.
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      "*.wasm": {
        type: "wasm",
      },
    },
  },
};

export default nextConfig;
