import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../../vitest.coverage.ts";

export default defineConfig({
  test: {
    coverage: workspaceCoverage(["convex/**/*.ts", "src/**/*.ts"]),
    name: "marvetta-convex",
    // Approximate the Convex runtime better than node
    env: {
      NODE_ENV: "test",
    },
    environment: "edge-runtime",
    include: ["convex/**/*.test.ts", "scripts/**/*.test.ts", "src/**/*.test.ts"],
    // Each file builds its own convexTest instance, so sharing the module graph
    // per worker is safe and halves the run by importing every module once.
    isolate: false,
  },
});
