import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The whole app is authenticated and per-request, so Cache Components is off.
  serverExternalPackages: ["firebase-admin"],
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
