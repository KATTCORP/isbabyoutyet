import { api } from "@strongbysofie/backend/convex/_generated/api";
import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { courseIcsResponse } from "@/lib/ics";
import { getLocale } from "@/paraglide/runtime";

/** A course's sessions as a calendar file (`courseCalendarPath`), in the visitor's language. */
export const Route = createFileRoute("/calendar/{$slug}.ics")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        const course = await client.query(api.courses.getPublicBySlug, {
          slug: opts.params.slug,
        });
        return courseIcsResponse(course, {
          locale: getLocale(),
          now: new Date(),
          siteUrl: import.meta.env.VITE_SITE_URL,
        });
      },
    },
  },
});
