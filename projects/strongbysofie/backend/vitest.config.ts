import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../../vitest.coverage.ts";

export default defineConfig({
  test: {
    coverage: workspaceCoverage(["convex/**/*.ts", "src/**/*.ts"]),
    name: "strongbysofie-convex",
    // Approximate the Convex runtime better than node
    env: {
      CONVEX_SITE_URL: "https://convex.test",
      NODE_ENV: "test",
      SITE_URL: "http://localhost:3004",
    },
    environment: "edge-runtime",
    include: ["convex/**/*.test.ts", "scripts/**/*.test.ts", "src/**/*.test.ts"],
    // Each file builds its own convexTest instance, so sharing the module graph
    // per worker is safe and halves the run by importing every module once.
    isolate: false,
  },
});
