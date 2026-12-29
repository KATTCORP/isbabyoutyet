import { withClientIp, withoutWorkersDevIndexing } from "./lib/workers";
import app from "./server";

/** The Worker's entry (`vite.config.ts`): the same app as on Vercel, behind what only Workers need. */
export default {
  async fetch(request: Request) {
    return withoutWorkersDevIndexing(await app.fetch(withClientIp(request)), request);
  },
};
