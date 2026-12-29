import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withoutSharedTraceMeta } from "@workspace/cdn-purge/trace-meta";
import { wrapFetchWithSentry } from "@workspace/sentry/server";

import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { withWorkersCache } from "@/lib/workers-cache";
import { withoutWorkersDevIndexing } from "@/lib/workers-dev";
import { paraglideMiddleware } from "./paraglide/server.js";

registerAcceptLanguageStrategy();

const app = wrapFetchWithSentry({
  fetch: async (request) => {
    const rendered = await paraglideMiddleware(
      request,
      async (context) => await handler.fetch(context.request),
    );
    return withWorkersCache(rendered, request);
  },
});

// Sentry writes the request's trace into each page's <head> after the
// steps above; a page the CDN shares goes without, or every visitor who got
// the copy would join that one request's trace.
export default createServerEntry({
  fetch: async (request, opts) =>
    withoutWorkersDevIndexing(withoutSharedTraceMeta(await app.fetch(request, opts)), request),
});
