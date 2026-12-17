import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { wrapFetchWithSentry } from "@workspace/sentry/server";

import { withCdnCache, withoutCookieVary } from "@/lib/cdn-cache";
import { takeLocaleCacheKey } from "@/lib/locale-cache-key";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { paraglideMiddleware } from "./paraglide/server.js";

registerAcceptLanguageStrategy();

export default createServerEntry(
  wrapFetchWithSentry({
    async fetch(request) {
      const cacheKey = takeLocaleCacheKey(request);
      const rendered = await paraglideMiddleware(cacheKey.request, async (context) => {
        const response = await handler.fetch(context.request);
        return withCdnCache(response, {
          keyedLocale: cacheKey.locale,
          locale: context.locale,
          request: cacheKey.request,
        });
      });
      // After Paraglide, whose `Vary: Cookie` would keep the CDN from caching the page.
      return withoutCookieVary(rendered);
    },
  }),
);
