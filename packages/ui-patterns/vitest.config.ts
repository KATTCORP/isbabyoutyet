import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../vitest.coverage.ts";

export default defineConfig({
  test: {
    coverage: workspaceCoverage(["src/**/*.{ts,tsx}"]),
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    name: "ui-patterns",
  },
});
