import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import posterCss from "@/components/designs/poster/poster.css?url";
import { PosterView } from "@/components/designs/poster/poster-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

export const Route = createFileRoute("/designs/poster")({
  component: PosterDesign,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      {
        href: "https://fonts.googleapis.com/css2?family=Alfa+Slab+One&display=swap",
        rel: "stylesheet",
      },
      { href: posterCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("poster")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function PosterDesign() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  // Subscribing to the context locale re-renders on an in-place language switch.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <PosterView courses={courses} locale={locale} />;
}
