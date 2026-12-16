import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import noirCss from "@/components/designs/noir/noir.css?url";
import { HomeView } from "@/components/home/home-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { homeLinks, homeMeta, homeScripts } from "@/lib/seo";
import { siteOrigin } from "@/lib/site-url";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({
    links: [{ href: noirCss, rel: "stylesheet" }, ...homeLinks(siteOrigin())],
    meta: [...homeMeta(siteOrigin())],
    scripts: [...homeScripts(siteOrigin())],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function HomePage() {
  // Live in the browser: a course Sofie opens, or a day that fills up, shows
  // without a reload. The context locale re-renders the page on an in-place
  // language switch, even when the URL is unchanged.
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <HomeView courses={courses} locale={locale} />;
}
