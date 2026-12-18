import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { adminCalendarRoute } from "@/lib/admin-calendar";
import { siteOrigin } from "@/lib/site-url";

/**
 * Sofie's calendar of every class, for her calendar app to subscribe to
 * (`adminCalendarRoute`). No sign-in: the token in the address is the key.
 */
export const Route = createFileRoute("/calendar/admin/{$token}.ics")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await adminCalendarRoute(client.query.bind(client), {
          now: new Date(),
          request: opts.request,
          siteUrl: siteOrigin(),
          token: opts.params.token,
        });
      },
    },
  },
});
