import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import kineticCss from "@/components/designs/kinetic/kinetic.css?url";
import { KineticView } from "@/components/designs/kinetic/kinetic-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

export const Route = createFileRoute("/designs/kinetic")({
  component: KineticDesign,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      {
        // A soft, rounded face for the timers, times and small labels.
        href: "https://fonts.googleapis.com/css2?family=Fredoka:wght@500..700&display=swap",
        rel: "stylesheet",
      },
      { href: kineticCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("kinetic")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function KineticDesign() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  // Subscribing to the context locale re-renders on an in-place language switch.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <KineticView courses={courses} locale={locale} />;
}
