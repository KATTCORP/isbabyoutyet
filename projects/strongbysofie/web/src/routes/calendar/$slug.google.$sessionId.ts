import { api } from "@strongbysofie/backend/convex/_generated/api";
import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { calendarQuery, googleCalendarResponse } from "@/lib/calendar";
import { getLocale } from "@/paraglide/runtime";

/**
 * One session day into Google Calendar (`googleCalendarPath`): a redirect to
 * Google's "add event" page, made from the course as it is now, in
 * `?lang=` or the visitor's language.
 */
export const Route = createFileRoute("/calendar/$slug/google/$sessionId")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        const course = await client.query(api.courses.getPublicBySlug, {
          slug: opts.params.slug,
        });
        return googleCalendarResponse(course, {
          locale: calendarQuery(opts.request, getLocale()).locale,
          sessionId: opts.params.sessionId,
          siteUrl: import.meta.env.VITE_SITE_URL,
        });
      },
    },
  },
});
