import { defineConfig } from "vitest/config";
import { webUnitProject } from "./projects/isbabyoutyet/web/vitest.config.ts";

/**
 * Monorepo Vitest projects (formerly "workspaces").
 * Run all packages from the repo root with `pnpm test` / `pnpm exec vitest run`.
 * Coverage is per workspace (`workspaceCoverage` in `vitest.coverage.ts`); run it
 * with `pnpm test:coverage` (Turbo).
 */
export default defineConfig({
  test: {
    // Vitest's default includes every `package.json`, so `--changed` reran the
    // whole monorepo whenever a script line moved. Dependency changes land in
    // the lockfile, which still forces a full run.
    forceRerunTriggers: ["**/pnpm-lock.yaml", "**/{vitest,vite}.config.*/**"],
    fsModuleCache: true,
    projects: [
      "projects/isbabyoutyet/backend",
      "projects/sous-vide-guide/web",
      "projects/marvetta/backend",
      "projects/marvetta/web",
      "projects/strongbysofie/backend",
      "projects/strongbysofie/web",
      "packages/runtime",
      "packages/cdn-purge",
      "packages/sentry",
      "packages/scripts",
      "packages/oxlint-plugins",
      "packages/convex-cli",
      "packages/convex-query",
      "packages/ui-patterns",
      "projects/isbabyoutyet/email",
      "projects/strongbysofie/email",
      webUnitProject,
    ],
  },
});
