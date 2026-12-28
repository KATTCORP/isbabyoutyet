import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../../vitest.coverage.ts";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    coverage: workspaceCoverage(["src/**/*.{ts,tsx}"]),
    environment: "node",
    // Keep the auth and Convex clients off real backends, so unit tests never
    // dial a running `pnpm dev` (ports 3004 / 3230).
    env: {
      VITE_CONVEX_SITE_URL: "https://example.invalid",
      VITE_CONVEX_URL: "https://example.invalid",
      VITE_SHARE_IMAGE_BUILD: "test",
      VITE_SITE_URL: "https://example.test",
    },
    include: ["src/**/*.test.{ts,tsx}"],
    // Reuse one module graph per worker instead of importing React, Convex and the router again
    // for every file. Tests must restore any global they touch; `using` helpers do.
    isolate: false,
    name: "strongbysofie-web",
    setupFiles: [
      "./src/test/stubBetterAuthHost.ts",
      "./src/test/stubBrowserLanguage.ts",
      "./src/test/stubIntersectionObserver.ts",
    ],
  },
});
