import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { legacyPolyfills } from "@workspace/browser-support/vite";
import { sentryVitePlugins } from "@workspace/sentry/vite";

const config = defineConfig({
  plugins: [
    paraglideVitePlugin({
      cookieName: "PARAGLIDE_LOCALE",
      emitTsDeclarations: true,
      outdir: "./src/paraglide",
      outputStructure: "message-modules",
      project: "./project.inlang",
      strategy: ["cookie", "custom-acceptLanguage", "baseLocale"],
    }),
    tailwindcss(),
    // Server entry is the default `src/server.ts` (paraglideMiddleware + Accept-Language).
    tanstackStart(),
    viteReact(),
    // Lowers client syntax to the browser floor and serves core-js to older browsers.
    legacyPolyfills(),
    ...sentryVitePlugins({ appName: "sous-vide-guide" }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
});

export default config;
