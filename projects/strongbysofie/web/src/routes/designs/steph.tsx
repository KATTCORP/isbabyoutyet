import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import stephCss from "@/components/designs/steph/steph.css?url";
import { StephView } from "@/components/designs/steph/steph-view";
import { designName } from "@/lib/designs";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=Fraunces:ital,opsz,wght,SOFT@0,9..144,400,100;1,9..144,400,100&display=swap";

export const Route = createFileRoute("/designs/steph")({
  component: StephPage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: stephCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("steph")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function StephPage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <StephView courses={courses} locale={locale} />;
}
