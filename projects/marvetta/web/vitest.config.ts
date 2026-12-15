import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../../vitest.coverage.ts";

export default defineConfig({
  // Tests run as a preview build; `chooseBrand` and `BrandPicker` take the
  // gate as an argument where a test needs production.
  define: { BRAND_PICKER: "true" },
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    coverage: workspaceCoverage(["src/**/*.{ts,tsx}"]),
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    name: "marvetta-web",
  },
});
