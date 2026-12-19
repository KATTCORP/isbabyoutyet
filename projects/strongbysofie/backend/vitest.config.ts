import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../../vitest.coverage.ts";

export default defineConfig({
  test: {
    coverage: workspaceCoverage(["convex/**/*.ts", "src/**/*.ts"]),
    name: "strongbysofie-convex",
    // Approximate the Convex runtime better than node
    env: {
      BETTER_AUTH_SECRET: "test-secret-for-vitest-at-least-32-chars",
      CONVEX_SITE_URL: "https://convex.test",
      EMAIL_FROM: "noreply@example.com",
      // As on a local backend: the fake sender (`src/localDevEnv.ts`).
      EMAIL_SENDER: "fake",
      NODE_ENV: "test",
      // The public development key (`DEV_PERSONAL_DATA_KEY`).
      PERSONAL_DATA_KEY: "c3Ryb25nYnlzb2ZpZS1sb2NhbC1kZXYta2V5LTAwMDA=",
      SITE_URL: "http://localhost:3004",
      // As on a local backend: the fake Swish (`src/swish/client.ts`).
      SWISH_API_URL: "fake",
    },
    environment: "edge-runtime",
    include: ["convex/**/*.test.ts", "scripts/**/*.test.ts", "src/**/*.test.ts"],
    // Each file builds its own convexTest instance, so sharing the module graph
    // per worker is safe and halves the run by importing every module once.
    isolate: false,
    server: {
      deps: {
        // Bundle component packages so their source can be imported directly
        // in tests via t.registerComponent
        inline: [
          "@convex-dev/better-auth",
          "@convex-dev/migrations",
          "@convex-dev/rate-limiter",
          "@convex-dev/state-machines",
          "@convex-dev/batch-worker",
        ],
      },
    },
  },
});
