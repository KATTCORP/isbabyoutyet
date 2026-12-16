import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import noirCss from "@/components/designs/noir/noir.css?url";
import { NoirView } from "@/components/designs/noir/noir-view";
import { designName } from "@/lib/designs";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&family=Jost:wght@400;500;600&family=Mr+Dafoe&family=Saira+Stencil+One&display=swap";

export const Route = createFileRoute("/designs/noir")({
  component: NoirPage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: noirCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("noir")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function NoirPage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <NoirView courses={courses} locale={locale} />;
}
