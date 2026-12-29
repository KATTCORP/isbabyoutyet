import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withoutSharedTraceMeta } from "@workspace/cdn-purge/trace-meta";
import { wrapFetchWithSentry } from "@workspace/sentry/server";

import { withCdnCache, withoutCookieVary } from "@/lib/cdn-cache";
import { takeLocaleCacheKey } from "@/lib/locale-cache-key";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { withWorkersCache } from "@/lib/workers-cache";
import { withoutWorkersDevIndexing } from "@/lib/workers-dev";
import { paraglideMiddleware } from "./paraglide/server.js";

registerAcceptLanguageStrategy();

async function fetchOnVercel(request: Request) {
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
}

async function fetchOnWorkers(request: Request) {
  const rendered = await paraglideMiddleware(
    request,
    async (context) => await handler.fetch(context.request),
  );
  return withWorkersCache(rendered, request);
}

const app = wrapFetchWithSentry({
  fetch: async (request) =>
    await (process.env.VERCEL === undefined ? fetchOnWorkers(request) : fetchOnVercel(request)),
});

// Sentry writes the request's trace into each page's <head> after the
// steps above; a page the CDN shares goes without, or every visitor who got
// the copy would join that one request's trace.
export default createServerEntry({
  fetch: async (request, opts) =>
    withoutWorkersDevIndexing(withoutSharedTraceMeta(await app.fetch(request, opts)), request),
});
