import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withoutSharedTraceMeta } from "@workspace/cdn-purge/trace-meta";
import { wrapFetchWithSentry } from "@workspace/sentry/server";

import { finishCaching } from "@/lib/cdn-cache";
import { takeLocaleCacheKey } from "@/lib/locale-cache-key";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { baseLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { paraglideMiddleware } from "./paraglide/server.js";

registerAcceptLanguageStrategy();

const app = wrapFetchWithSentry({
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
});

// Sentry writes the request's trace into each page's <head> after the
// steps above; a page the CDN shares goes without, or every visitor who got
// the copy would join that one request's trace.
export default createServerEntry({
  fetch: async (request, opts) => withoutSharedTraceMeta(await app.fetch(request, opts)),
});
