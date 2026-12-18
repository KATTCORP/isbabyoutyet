import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { adminCalendarRoute } from "@/lib/admin-calendar";
import type { AdminFeedBackend } from "@/lib/admin-calendar";
import { siteOrigin } from "@/lib/site-url";

/**
 * An admin's calendar of every class, for their calendar app to subscribe
 * to (`adminCalendarRoute`). No sign-in: the token in the address, one per
 * admin, is the key.
 */
export const Route = createFileRoute("/calendar/admin/{$token}.ics")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        const feed = {
          markVisited: client.mutation.bind(client),
          read: client.query.bind(client),
        } satisfies AdminFeedBackend;
        return await adminCalendarRoute(feed, {
          now: new Date(),
          request: opts.request,
          siteUrl: siteOrigin(),
          token: opts.params.token,
        });
      },
    },
  },
});
