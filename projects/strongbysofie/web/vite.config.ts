import type { Plugin } from "vite";
import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { legacyPolyfills } from "@workspace/browser-support/vite";
import { sentryVitePlugins } from "@workspace/sentry/vite";
import { readFileSync } from "node:fs";

import { parseBuildEnv } from "./src/lib/build-env.ts";
import {
  LIVE_PREVIEW_BRANCH,
  LIVE_PREVIEW_SITE_URL,
  PRODUCTION_SITE_URL,
  REDIRECTED_HOSTS,
} from "@strongbysofie/backend/src/site";

import { emailAssetCors } from "./src/lib/email-asset-cors.ts";
import { hostRedirectRoutes } from "./src/lib/host-redirects.ts";
import { localeCacheKeyRoutes } from "./src/lib/locale-cache-key.ts";
import { PHOTO_WIDTHS } from "./src/lib/photo-url.ts";
import { previewDeploymentDefine } from "./src/lib/preview-deployment.ts";

const localeCookieName = "PARAGLIDE_LOCALE";

const inlangSettings: { locales: ReadonlyArray<string> } = JSON.parse(
  readFileSync(new URL("project.inlang/settings.json", import.meta.url), "utf8"),
);

/**
 * Base UI pulls in `use-sync-external-store/shim`, a CJS-only module. Vite/Rolldown
 * SSR lowers its `require("react")` to a runtime `createRequire` call. On Vercel
 * that fails with `Cannot find module 'react'` because the serverless function has
 * no node_modules (nitrojs/nitro#4171, rolldown#9407). React 19 already exports
 * `useSyncExternalStore`, so alias the basic shim to `react`.
 *
 * Do NOT alias `shim/with-selector` — that exports `useSyncExternalStoreWithSelector`,
 * which is not on the React package.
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
 * `@resvg/resvg-js` (the share images, `src/lib/og/og-image.tsx`) loads a
 * NAPI `.node` binary. Rolldown tries to parse that file as UTF-8 and
 * crashes, so it stays a plain `require` (as in Is Baby Out Yet?).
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
 * Nitro's Vite dev middleware treats every `Sec-Fetch-Dest: image` request
 * as a static file before TanStack Start sees it, so under `vite dev` an
 * `<img src="/og/...">` would never reach the share image routes.
 */
function routeShareImagesThroughSsr(): Plugin {
  return {
    configureServer(server) {
      server.middlewares.use((...args) => {
        const request = args[0];
        const next = args[2];
        const pathname = request.url?.split(/[?#]/, 1)[0];
        if (request.headers["sec-fetch-dest"] === "image" && pathname?.startsWith("/og/")) {
          delete request.headers["sec-fetch-dest"];
        }
        next();
      });
    },
    enforce: "pre",
    name: "route-share-images-through-ssr",
  };
}

/**
 * Fails a real build (not tools like knip that only load this config) before
 * anything is bundled when a variable the deployed site needs is missing.
 */
function requireBuildEnv(): Plugin {
  let mode = "production";
  return {
    apply: "build",
    buildStart() {
      parseBuildEnv({ ...loadEnv(mode, import.meta.dirname, ""), ...process.env });
    },
    configResolved(resolved) {
      mode = resolved.mode;
    },
    name: "require-build-env",
  };
}

/**
 * The live preview's build is made for `LIVE_PREVIEW_SITE_URL` (see
 * `backend/scripts/vercelEnv.ts`), so its branch's own `vercel.app` host
 * sends everyone there. Every other build leaves its hosts alone.
 */
const livePreviewBranchHost =
  process.env.VERCEL_GIT_COMMIT_REF === LIVE_PREVIEW_BRANCH
    ? process.env.VERCEL_BRANCH_URL
    : undefined;

/**
 * The build the share images are drawn by, part of each image's checksum
 * address (`src/lib/og/share-courses.ts`): the commit on Vercel; anywhere
 * else a value of this build's own, so an address never outlives the
 * drawing it names.
 */
const shareImageBuild =
  present(process.env.VERCEL_GIT_COMMIT_SHA) ?? `local-${Date.now().toString(36)}`;

function present(value: string | undefined) {
  return value === undefined || value === "" ? undefined : value;
}

const config = defineConfig({
  optimizeDeps: {
    exclude: ["@resvg/resvg-js"],
  },
  plugins: [
    requireBuildEnv(),
    {
      // Marks a Vercel preview build: see src/lib/preview-deployment.ts.
      config: () => ({ define: previewDeploymentDefine(process.env) }),
      name: "preview-deployment",
    },
    {
      config: () => ({
        define: { "import.meta.env.VITE_SHARE_IMAGE_BUILD": JSON.stringify(shareImageBuild) },
      }),
      name: "share-image-build",
    },
    aliasUseSyncExternalStoreShim(),
    skipNativeNodeAddons(),
    routeShareImagesThroughSsr(),
    // The email fonts for the admin's sandboxed preview: see src/lib/email-asset-cors.ts.
    emailAssetCors(),
    paraglideVitePlugin({
      cookieName: localeCookieName,
      emitTsDeclarations: true,
      outdir: "./src/paraglide",
      outputStructure: "message-modules",
      project: "./project.inlang",
      strategy: ["custom-addressLocale", "cookie", "custom-acceptLanguage", "baseLocale"],
    }),
    // Keep the SSR service graph in one chunk; still split real node_modules
    // into `_libs`. Avoid `inlineDynamicImports` — it worsens the leaked
    // `require('react')` failure on Vercel (nitro#4171).
    nitro({
      preset: "vercel",
      rolldownConfig: {
        // The server bundle has no client boundary, so the `"use client"`
        // directives in TanStack and other client libraries are meaningless
        // here.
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
      // Nitro puts these ahead of its own routes. See src/lib/cdn-cache.ts.
      vercel: {
        config: {
          // Vercel resizes Sofie's photos on first request and keeps the result,
          // so no build ever processes an image. See src/lib/photo-url.ts.
          images: {
            domains: [],
            formats: ["image/avif", "image/webp"],
            minimumCacheTTL: 60 * 60 * 24 * 31,
            sizes: [...PHOTO_WIDTHS],
          },
          routes: [
            // The old addresses go to the site's own one first, before anything is served.
            ...hostRedirectRoutes({ hosts: REDIRECTED_HOSTS, target: PRODUCTION_SITE_URL }),
            ...hostRedirectRoutes({
              hosts: livePreviewBranchHost ? [livePreviewBranchHost] : [],
              target: LIVE_PREVIEW_SITE_URL,
            }),
            ...localeCacheKeyRoutes({
              cookieName: localeCookieName,
              locales: inlangSettings.locales,
            }),
          ],
          version: 3,
        },
      },
    }),
    patchLeakedReactRequire(),
    tailwindcss(),
    // Server entry is the default `src/server.ts` (paraglideMiddleware + Accept-Language).
    tanstackStart({
      router: {
        // Tests sit beside the routes they cover.
        routeFileIgnorePattern: String.raw`\.test\.tsx?$`,
      },
    }),
    viteReact(),
    // Lowers client syntax to the browser floor and serves core-js to older browsers.
    legacyPolyfills(),
    ...sentryVitePlugins({ appName: "strongbysofie" }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  ssr: {
    external: ["@resvg/resvg-js"],
    optimizeDeps: {
      exclude: ["@resvg/resvg-js"],
    },
  },
});

export default config;
