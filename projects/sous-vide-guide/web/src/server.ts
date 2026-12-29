import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withoutSharedTraceMeta } from "@workspace/cdn-purge/trace-meta";
import { wrapFetchWithSentry } from "@workspace/sentry/server";

import { withCdnCache, withoutCookieVary } from "@/lib/cdn-cache";
import { takeLocaleCacheKey } from "@/lib/locale-cache-key";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { withoutWorkersDevIndexing } from "@/lib/workers-dev";
import { paraglideMiddleware } from "./paraglide/server.js";

registerAcceptLanguageStrategy();

const app = wrapFetchWithSentry({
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
});

// Sentry writes the request's trace into each page's <head> after the
// steps above; a page the CDN shares goes without, or every visitor who got
// the copy would join that one request's trace.
export default createServerEntry({
  fetch: async (request, opts) =>
    withoutWorkersDevIndexing(withoutSharedTraceMeta(await app.fetch(request, opts)), request),
});
