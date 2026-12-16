import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import bloomCss from "@/components/designs/bloom/bloom.css?url";
import { BloomView } from "@/components/designs/bloom/bloom-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,300..600,0..100,0..1;1,9..144,300..600,0..100,0..1&family=Nunito:ital,wght@0,400..800;1,400..800&display=swap";

export const Route = createFileRoute("/designs/bloom")({
  component: BloomPage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: bloomCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("bloom")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function BloomPage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <BloomView courses={courses} locale={locale} />;
}
