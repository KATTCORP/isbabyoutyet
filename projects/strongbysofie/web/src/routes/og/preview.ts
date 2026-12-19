import { createFileRoute, defaultParseSearch } from "@tanstack/react-router";
import { z } from "zod";

import { hasDemoLogin } from "@/lib/has-demo-login";
import { PREVIEW_COURSES, PREVIEW_TODAY } from "@/lib/og/preview-courses";
import { courseShareCard, homeShareCard } from "@/lib/og/share-courses";

const previewSearch = z.object({
  /** A preview course's slug: its own image instead of the home page's. */
  course: z.string().optional(),
  /** How many courses the home page's image gets: 0 for the brand card. */
  courses: z.coerce
    .number()
    .int()
    .min(0)
    .max(PREVIEW_COURSES.length)
    .default(PREVIEW_COURSES.length),
  lang: z.enum(["sv", "en"]).default("sv"),
});

/**
 * The share images drawn from made-up courses, to look at while working on
 * them: `/og/preview` (the home page's, `?courses=0` for none), and
 * `/og/preview?course=tjejpasset-kvall-2027` (a course's), each with
 * `?lang=en`. Local and previews only, like the demo login; never cached.
 */
export const Route = createFileRoute("/og/preview")({
  server: {
    handlers: {
      GET: async (opts) => {
        const search = previewSearch.safeParse(
          defaultParseSearch(new URL(opts.request.url).search),
        );
        if (!hasDemoLogin || !search.success) {
          return new Response(null, { status: 404 });
        }
        // Loaded here, so resvg and the fonts stay out of every other page's cold start.
        const drawing = await import("@/lib/og/og-image");
        const locale = search.data.lang;
        const course = PREVIEW_COURSES.find((candidate) => candidate.slug === search.data.course);
        if (search.data.course !== undefined && course === undefined) {
          return new Response(null, { status: 404 });
        }
        const element =
          course === undefined
            ? drawing.homeShareElement(
                homeShareCard(PREVIEW_COURSES.slice(0, search.data.courses), {
                  locale,
                  today: PREVIEW_TODAY,
                }),
              )
            : drawing.courseShareElement(courseShareCard(course, { locale, today: PREVIEW_TODAY }));
        return new Response(new Uint8Array(await drawing.renderShareImage(element)), {
          headers: { "Content-Type": "image/png" },
        });
      },
    },
  },
});
