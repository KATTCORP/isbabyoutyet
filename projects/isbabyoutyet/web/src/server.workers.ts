import { cache, exports, WorkerEntrypoint } from "cloudflare:workers";

import { sharedSecret } from "./lib/shared-secret";
import { withClientIp, withoutWorkersDevIndexing } from "./lib/workers";
import { answerVisitor, renderForCache } from "./lib/workers-cache";
import app from "./server";

/** The only entrypoint Cloudflare caches (`lib/workers-cache.ts`). */
export class AnonymousReads extends WorkerEntrypoint {
  async fetch(request: Request) {
    return await renderForCache(request, app.fetch);
  }

  /** A purge only reaches the cache of the entrypoint that asks for it. */
  async purge(tags: Array<string>) {
    return await cache.purge({ tags });
  }
}

/** Runs on every request: the same app as on Vercel (`server.ts`), or its cached answer. */
export default {
  async fetch(incoming: Request) {
    const request = await withClientIp(incoming, sharedSecret());
    const response = await answerVisitor(request, {
      cached: async (read) => await exports.AnonymousReads.fetch(read),
      render: app.fetch,
    });
    return withoutWorkersDevIndexing(response, incoming);
  },
};
