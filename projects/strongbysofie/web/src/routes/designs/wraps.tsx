import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import wrapsCss from "@/components/designs/wraps/wraps.css?url";
import { WrapsView } from "@/components/designs/wraps/wraps-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

export const Route = createFileRoute("/designs/wraps")({
  component: WrapsPage,
  head: () => ({
    links: [{ href: wrapsCss, rel: "stylesheet" }],
    meta: [{ title: `${designName("wraps")} · ${m.app_name()}` }],
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
});

function WrapsPage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <WrapsView courses={courses} locale={locale} />;
}
