import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // cacheComponents OFF by decision: this app is an authenticated live-data
  // dashboard — every route reads the session and the database per request, so
  // prerendered static shells + "use cache" scopes buy nothing and cost a
  // Blocking Route warning on every dashboard render (Next 16 requires
  // Suspense/io() choreography for uncached reads like auth() and new Date()).
  // partialPrefetching is disabled for the same reason (it requires
  // cacheComponents); neither buys anything for per-request dashboard routes.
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
