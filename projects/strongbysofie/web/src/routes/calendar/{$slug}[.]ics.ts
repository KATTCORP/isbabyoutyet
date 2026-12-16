import { api } from "@strongbysofie/backend/convex/_generated/api";
import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { calendarQuery } from "@/lib/calendar";
import { courseIcsResponse } from "@/lib/ics";
import { getLocale } from "@/paraglide/runtime";

/**
 * A course's sessions as a calendar file (`calendarFilePath`): every day, or
 * only `?sessions=tue,thu` (a booking's); in `?lang=` or the visitor's language.
 */
export const Route = createFileRoute("/calendar/{$slug}.ics")({
  server: {
    handlers: {
      GET: async (opts) => {
        const query = calendarQuery(opts.request, getLocale());
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        const course = await client.query(api.courses.getPublicBySlug, {
          slug: opts.params.slug,
        });
        return courseIcsResponse(course, {
          locale: query.locale,
          now: new Date(),
          sessionIds: query.sessionIds,
          siteUrl: import.meta.env.VITE_SITE_URL,
        });
      },
    },
  },
});
