import { defineConfig } from "vitest/config";
import { workspaceCoverage } from "../../vitest.coverage.ts";

export default defineConfig({
  // A jsdom test gets the browser builds of the SDK and the router, a Node test their server builds.
  environments: { client: { resolve: { conditions: ["browser", "module", "import"] } } },
  resolve: {
    alias: {
      "cloudflare:workers": new URL("src/test/cloudflareWorkers.ts", import.meta.url).pathname,
    },
  },
  test: {
    coverage: workspaceCoverage(["src/**/*.ts"]),
    environment: "node",
    include: ["src/**/*.test.ts"],
    name: "sentry",
    // Only what goes through Vite is resolved with the conditions above.
    server: { deps: { inline: [/\/@sentry\/(?!node|server)/, /\/@tanstack\//] } },
  },
});
