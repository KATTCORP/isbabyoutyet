import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { calendarFileRoute } from "@/lib/calendar-routes";
import { getLocale } from "@/paraglide/runtime";

/**
 * A course's sessions as a calendar file (`calendarFilePath`): every day, or
 * only `?sessions=tue,thu` (a booking's); in `?lang=` or the visitor's
 * language. `$slug` may be the course's id or an old slug, which redirect
 * to the current slug (`calendarFileRoute`).
 */
export const Route = createFileRoute("/calendar/{$slug}.ics")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await calendarFileRoute(client.query.bind(client), {
          now: new Date(),
          ref: opts.params.slug,
          request: opts.request,
          siteUrl: import.meta.env.VITE_SITE_URL,
          visitorLocale: getLocale(),
        });
      },
    },
  },
});
