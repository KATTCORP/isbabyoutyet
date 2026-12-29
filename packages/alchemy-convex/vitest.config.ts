import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../vitest.coverage.ts";

export default defineConfig({
  test: {
    coverage: workspaceCoverage(["src/**/*.ts"]),
    // The Alchemy engine reports each deploy otherwise.
    env: { DO_NOT_TRACK: "1" },
    environment: "node",
    include: ["src/**/*.test.ts"],
    name: "alchemy-convex",
  },
});
