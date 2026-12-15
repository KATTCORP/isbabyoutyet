import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import hejCss from "@/components/designs/hej/hej.css?url";
import { HejView } from "@/components/designs/hej/hej-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,200..800&display=swap";

export const Route = createFileRoute("/designs/hej")({
  component: HejPage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: hejCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("hej")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function HejPage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <HejView courses={courses} locale={locale} />;
}
