import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { wrapFetchWithSentry } from "@workspace/sentry/server";

import { finishCaching } from "@/lib/cdn-cache";
import { takeLocaleCacheKey } from "@/lib/locale-cache-key";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { baseLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { paraglideMiddleware } from "./paraglide/server.js";

registerAcceptLanguageStrategy();

export default createServerEntry(
  wrapFetchWithSentry({
    async fetch(request) {
      const cacheKey = takeLocaleCacheKey(request);
      let rendered: Locale = baseLocale;
      const response = await paraglideMiddleware(cacheKey.request, (context) => {
        rendered = context.locale;
        return handler.fetch(context.request);
      });
      // After Paraglide, whose `Vary: Cookie` would keep the CDN from caching anything.
      return finishCaching(response, {
        keyedLocale: cacheKey.locale,
        locale: rendered,
        request: cacheKey.request,
      });
    },
  }),
);
