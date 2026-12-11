import { defineConfig } from "vitest/config";
import path from "node:path";

// Runs against the Firebase emulators. Start them first (`npm run emulators`)
// or use `npm run test:integration`, which starts and stops them for you.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/empty.ts"),
    },
  },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    fileParallelism: false,
    testTimeout: 30000,
    env: {
      FIREBASE_PROJECT_ID: "demo-diazfinance",
      FIREBASE_WEB_API_KEY: "demo-api-key",
      FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099",
      FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080",
      // Fresh family per run so tests never see (or disturb) seeded development data.
      FAMILY_ID: `test-${Date.now()}`,
    },
  },
});
