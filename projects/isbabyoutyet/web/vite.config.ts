import type { Plugin } from "vite";
import { defineConfig, loadEnv } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { legacyPolyfills } from "@workspace/browser-support/vite";
import { sentryVitePlugins } from "@workspace/sentry/vite";

import { personalCacheKeyRoutes } from "./src/lib/personal-cache-key.ts";

/**
 * Base UI (and recharts, etc.) pull in `use-sync-external-store/shim`, a CJS-only
 * module. Vite/Rolldown SSR lowers its `require("react")` to a runtime
 * `createRequire` call. On Vercel that fails with `Cannot find module 'react'`
 * because the serverless function has no node_modules (nitrojs/nitro#4171,
 * rolldown#9407). React 19 already exports `useSyncExternalStore`, so alias the
 * basic shim to `react`.
 *
 * Do NOT alias `shim/with-selector` — that exports `useSyncExternalStoreWithSelector`,
 * which is not on the React package (client crash: "is not a function").
 */
function aliasUseSyncExternalStoreShim(): Plugin {
  return {
    config() {
      return {
        resolve: {
          alias: [
            {
              find: /^use-sync-external-store\/shim$/,
              replacement: "react",
            },
            {
              find: /^use-sync-external-store\/shim\/index\.js$/,
              replacement: "react",
            },
          ],
        },
      };
    },
    enforce: "pre",
    name: "alias-use-sync-external-store-shim",
  };
}

/**
 * `@resvg/resvg-js` loads a NAPI `.node` binary. Rolldown (Vite 8 dep
 * optimization + SSR) tries to parse that file as UTF-8 and crashes
 * (`UNLOADABLE_DEPENDENCY` / "stream did not contain valid UTF-8"). Keep the
 * package as a Node builtin-style require so OG PNG rendering still works.
 */
function skipNativeNodeAddons(): Plugin {
  return {
    enforce: "pre",
    name: "skip-native-node-addons",
    resolveId(source) {
      if (!source.endsWith(".node")) {
        return null;
      }
      return { external: true, id: source };
    },
  };
}

/**
 * Nitro's Vite dev middleware classifies every `Sec-Fetch-Dest: image`
 * request as a static asset before TanStack Start can dispatch extensionless
 * server routes. Keep generated `/og` images on the SSR path in development.
 */
function routeGeneratedImagesThroughSsr(): Plugin {
  return {
    configureServer(server) {
      server.middlewares.use((...args) => {
        const request = args[0];
        const next = args[2];
        const pathname = request.url?.split(/[?#]/, 1)[0];
        if (
          request.headers["sec-fetch-dest"] === "image" &&
          (pathname === "/og" || pathname?.startsWith("/og/"))
        ) {
          delete request.headers["sec-fetch-dest"];
        }
        next();
      });
    },
    enforce: "pre",
    name: "route-generated-images-through-ssr",
  };
}

/**
 * `@tanstack/devtools-ui` is Solid and imports `use` from `solid-js/web`.
 * That export exists only in the browser build; Nitro resolves
 * `solid-js/web/dist/server.js` and fails (`MISSING_EXPORT`, tanstack/devtools#187).
 * Replace our host module on server environments so preview can keep Devtools
 * in the client bundle without pulling Solid into the serverless graph.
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
 * Belt-and-suspenders for any remaining leaked `__require("react")` after the
 * shim alias (same rewrite as discussed on nitro#4171).
 */
function patchLeakedReactRequire(): Plugin {
  return {
    enforce: "post",
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk" || !chunk.code.includes('__require("react")')) {
          continue;
        }
        const match = chunk.code.match(/\brequire_react(?:\$\d+)?\b/);
        if (!match) {
          continue;
        }
        chunk.code = chunk.code.replaceAll('__require("react")', `${match[0]}()`);
      }
    },
    name: "patch-leaked-react-require",
  };
}

/**
 * Set by Alchemy, which adds its own Cloudflare plugin to the build. Nitro and
 * its workarounds are for Vercel only.
 */
const isWorkersBuild = process.env.ALCHEMY_CLOUDFLARE_VITE_INJECTED === "1";

const config = defineConfig((env) => ({
  define: { "import.meta.env.VITE_ON_WORKERS": JSON.stringify(isWorkersBuild) },
  optimizeDeps: {
    exclude: ["@resvg/resvg-js"],
  },
  plugins: [
    // Docs require devtools() as the first Vite plugin:
    // https://tanstack.com/devtools/latest/docs/quick-start#vite-plugin
    // Preview sets VITE_HAS_DEMO_LOGIN so `vite build` keeps the UI; production
    // leaves it unset and the plugin strips every TanStack Devtools import.
    // Local `vite dev` never runs the strip pass. It comes from
    // `.env.production.local` on Vercel and `.env.preview` on Cloudflare, so
    // read it the way `import.meta.env` does.
    devtools({
      removeDevtoolsOnBuild:
        loadEnv(env.mode, import.meta.dirname, "VITE_").VITE_HAS_DEMO_LOGIN !== "true",
    }),
    stubTanstackDevtoolsOnServer(),
    isWorkersBuild ? null : aliasUseSyncExternalStoreShim(),
    skipNativeNodeAddons(),
    routeGeneratedImagesThroughSsr(),
    paraglideVitePlugin({
      cookieName: "PARAGLIDE_LOCALE",
      emitTsDeclarations: true,
      outdir: "./src/paraglide",
      outputStructure: "message-modules",
      project: "./project.inlang",
      strategy: ["cookie", "preferredLanguage", "baseLocale"],
    }),
    // Nitro Vite plugin is what Vercel uses to turn TanStack Start into
    // Functions + Fluid compute:
    // https://vercel.com/kb/guide/deploy-a-tanstack-start-app-to-vercel
    // Base UI grows the Nitro SSR rebundle enough that Rolldown's default split
    // creates circular `ssr`/`ssr2` chunks and drops `ssr_exports` (preview 500).
    // Keep the SSR service graph in one chunk; still split real node_modules
    // into `_libs`. Avoid `inlineDynamicImports` — it worsens the leaked
    // `require('react')` failure on Vercel (nitro#4171).
    isWorkersBuild
      ? null
      : nitro({
          rolldownConfig: {
            // The server bundle has no client boundary, so the `"use client"`
            // directives in TanStack, Motion, and other client libraries are
            // meaningless here.
            checks: { moduleLevelDirective: false },
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: "ssr",
                    test: /[/\\]node_modules[/\\]\.nitro[/\\]vite[/\\]services[/\\]ssr[/\\]/,
                  },
                  {
                    name(id: string) {
                      const match =
                        /[/\\]node_modules[/\\](?:\.pnpm[/\\][^/]+[/\\]node_modules[/\\])?(?:(@[^/]+[/\\][^/]+)|([^/]+))/i.exec(
                          id,
                        );
                      const name = match?.[1] ?? match?.[2];
                      return name ? name.replaceAll(/[/\\+@]/g, "_") : "vendor";
                    },
                    test: /node_modules[/\\](?!(?:nitro|nitro-nightly)[/\\])[^.]/,
                  },
                ],
              },
            },
          },
          // satori's harfbuzzjs is Emscripten CJS that finds `hb.wasm` through
          // `__dirname`. Bundled into an ESM `_libs` chunk, `__dirname` is
          // undefined and every `/og` image 500s, so ship the whole package to
          // node_modules instead.
          traceDeps: ["harfbuzzjs*"],
          // Nitro puts these ahead of its own routes. See src/lib/cache.ts.
          vercel: {
            config: {
              routes: personalCacheKeyRoutes(),
              version: 3,
            },
          },
        }),
    isWorkersBuild ? null : patchLeakedReactRequire(),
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
    external: ["@resvg/resvg-js"],
    noExternal: ["@convex-dev/better-auth"],
    optimizeDeps: {
      exclude: ["@resvg/resvg-js"],
    },
  },
}));

export default config;
