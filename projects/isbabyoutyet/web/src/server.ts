import "./instrument.server";

import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withoutSharedTraceMeta } from "@workspace/cdn-purge/trace-meta";
import { wrapFetchWithSentry } from "@workspace/sentry/server";
import { paraglideMiddleware } from "./paraglide/server.js";
import { finishCaching } from "./lib/cache";
import { keepDraftCookiesWhereRead } from "./lib/form-drafts";
import { takePersonalCacheKey } from "./lib/personal-cache-key";

const app = wrapFetchWithSentry({
  async fetch(incoming) {
    const personalKey = takePersonalCacheKey(incoming);
    const personal = personalKey.personal;
    // Form-draft cookies reach only pages the CDN never shares.
    const request = keepDraftCookiesWhereRead(personalKey.request);
    const response = await paraglideMiddleware(request, () => handler.fetch(request));
    return finishCaching(response, { personal, request });
  },
});

// Sentry writes the request's trace into each page's <head> after the
// steps above; a page the CDN shares goes without, or every visitor who got
// the copy would join that one request's trace.
export default createServerEntry({
  fetch: async (request, opts) => withoutSharedTraceMeta(await app.fetch(request, opts)),
});
