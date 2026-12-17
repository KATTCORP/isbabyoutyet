import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { googleCalendarRoute } from "@/lib/calendar-routes";
import { getLocale } from "@/paraglide/runtime";

/**
 * One session day into Google Calendar (`googleCalendarPath`): a redirect to
 * Google's "add event" page, made from the course as it is now, in
 * `?lang=` or the visitor's language. `$slug` may be the course's id or an
 * old slug, which redirect to the current slug (`googleCalendarRoute`).
 */
export const Route = createFileRoute("/calendar/$slug/google/$sessionId")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await googleCalendarRoute(client.query.bind(client), {
          ref: opts.params.slug,
          request: opts.request,
          sessionId: opts.params.sessionId,
          siteUrl: import.meta.env.VITE_SITE_URL,
          visitorLocale: getLocale(),
        });
      },
    },
  },
});
