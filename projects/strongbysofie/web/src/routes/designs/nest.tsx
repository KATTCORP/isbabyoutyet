import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import nestCss from "@/components/designs/nest/nest.css?url";
import { NestView } from "@/components/designs/nest/nest-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap";

export const Route = createFileRoute("/designs/nest")({
  component: NestPage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: nestCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("nest")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function NestPage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <NestView courses={courses} locale={locale} />;
}
