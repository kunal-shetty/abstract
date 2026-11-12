import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Content is file-backed and edited from the admin panel, so pages render per request.
  cacheComponents: false,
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
