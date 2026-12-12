import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The whole app is authenticated and per-request, so Cache Components is off.
  serverExternalPackages: ["firebase-admin"],
  // Lets a phone on the home Wi-Fi (http://192.168.x.x:3001) use the dev server. Dev-only; ignored in production.
  allowedDevOrigins: ["192.168.*.*"],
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
