import type { Plugin } from "vite";
import { defineConfig, loadEnv } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { legacyPolyfills } from "@workspace/browser-support/vite";
import { sentryVitePlugins } from "@workspace/sentry/vite";

import { compiledWasm } from "./compiled-wasm.ts";

/**
 * `@tanstack/devtools-ui` is Solid and imports `use` from `solid-js/web`.
 * That export exists only in the browser build; the server build resolves
 * `solid-js/web/dist/server.js` and fails (`MISSING_EXPORT`, tanstack/devtools#187).
 * Replace our host module on server environments so preview can keep Devtools
 * in the client bundle without pulling Solid into the server bundle.
 */
function stubTanstackDevtoolsOnServer(): Plugin {
  const stubId = "\0stub-tanstack-devtools-ssr";
  return {
    applyToEnvironment(environment) {
      return environment.config.consumer === "server";
    },
    enforce: "pre",
    load(id) {
      if (id !== stubId) {
        return null;
      }
      return "export function TanStackAppDevtools() { return null; }\n";
    },
    name: "stub-tanstack-devtools-on-server",
    resolveId(source) {
      if (!/(?:^|[/\\])tanstack-devtools(?:\.[cm]?[jt]sx?)?$/.test(source)) {
        return null;
      }
      return stubId;
    },
  };
}

/**
 * Set by Alchemy, which adds its own Cloudflare plugin to the build. Without it
 * (local development, and builds that check the bundle) the app runs in Node.
 */
const isWorkersBuild = process.env.ALCHEMY_CLOUDFLARE_VITE_INJECTED === "1";

const config = defineConfig((env) => ({
  plugins: [
    // Docs require devtools() as the first Vite plugin:
    // https://tanstack.com/devtools/latest/docs/quick-start#vite-plugin
    // Preview sets VITE_HAS_DEMO_LOGIN so `vite build` keeps the UI; production
    // leaves it unset and the plugin strips every TanStack Devtools import.
    // Local `vite dev` never runs the strip pass. It comes from
    // `.env.preview`, so read it the way `import.meta.env` does.
    devtools({
      removeDevtoolsOnBuild:
        loadEnv(env.mode, import.meta.dirname, "VITE_").VITE_HAS_DEMO_LOGIN !== "true",
    }),
    stubTanstackDevtoolsOnServer(),
    isWorkersBuild ? null : compiledWasm(),
    paraglideVitePlugin({
      cookieName: "PARAGLIDE_LOCALE",
      emitTsDeclarations: true,
      outdir: "./src/paraglide",
      outputStructure: "message-modules",
      project: "./project.inlang",
      strategy: ["cookie", "preferredLanguage", "baseLocale"],
    }),
    tailwindcss(),
    tanstackStart({
      router: {
        // Tests sit beside the routes they cover.
        routeFileIgnorePattern: String.raw`\.test\.tsx?$`,
      },
      // Entries resolve from `src`, and one that is not found is skipped
      // without an error. The default is `src/server.ts`.
      server: isWorkersBuild ? { entry: "server.workers" } : {},
    }),
    viteReact({ compiler: true }),
    // Lowers client syntax to the browser floor and serves core-js to older browsers.
    legacyPolyfills(),
    ...sentryVitePlugins({ appName: "isbabyoutyet" }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  ssr: {
    noExternal: ["@convex-dev/better-auth"],
  },
}));

export default config;
