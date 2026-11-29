import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // no development badge: it would be captured in still exports and screenshot tests
  devIndicators: false,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The browser talks to the API on the same origin, so the session cookie stays first-party.
  async rewrites() {
    const api = process.env.API_URL ?? "http://localhost:8000";
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
