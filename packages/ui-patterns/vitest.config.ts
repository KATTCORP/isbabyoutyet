import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../vitest.coverage.ts";

export default defineConfig({
  test: {
    coverage: workspaceCoverage(["src/**/*.{ts,tsx}"]),
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // Reuse one module graph per worker instead of importing React and Base UI again
    // for every file. Tests must restore any global they touch; `using` helpers do.
    isolate: false,
    name: "ui-patterns",
  },
});
