import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../../vitest.coverage.ts";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    coverage: workspaceCoverage(["src/**/*.{ts,tsx}"]),
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // Reuse one module graph per worker instead of importing React and the router again
    // for every file. Tests must restore any global they touch; `using` helpers do.
    isolate: false,
    name: "sous-vide-guide-web",
  },
});
