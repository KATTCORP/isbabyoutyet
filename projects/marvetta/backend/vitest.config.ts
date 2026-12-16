import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../../vitest.coverage.ts";

export default defineConfig({
  test: {
    coverage: workspaceCoverage(["convex/**/*.ts", "src/**/*.ts"]),
    name: "marvetta-convex",
    // Approximate the Convex runtime better than node
    env: {
      BETTER_AUTH_SECRET: "test-secret-for-vitest-at-least-32-chars",
      COACH_INVITE_CODE: "test-invite-code",
      CONVEX_SITE_URL: "https://convex.test",
      EMAIL_FROM: "noreply@example.com",
      NODE_ENV: "test",
      RESEND_API_KEY: "test-resend-key",
      SITE_URL: "http://localhost:3003",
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
        inline: ["@convex-dev/better-auth"],
      },
    },
  },
});
