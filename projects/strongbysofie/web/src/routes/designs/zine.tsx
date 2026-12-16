import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import zineCss from "@/components/designs/zine/zine.css?url";
import { ZineView } from "@/components/designs/zine/zine-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Gochi+Hand&family=Space+Mono:wght@400;700&display=swap";

export const Route = createFileRoute("/designs/zine")({
  component: ZinePage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: zineCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("zine")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function ZinePage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <ZineView courses={courses} locale={locale} />;
}
