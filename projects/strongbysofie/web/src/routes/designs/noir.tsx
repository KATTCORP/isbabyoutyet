import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import noirCss from "@/components/designs/noir/noir.css?url";
import { NoirView } from "@/components/designs/noir/noir-view";
import { designName } from "@/lib/designs";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/designs/noir")({
  component: NoirPage,
  head: () => ({
    links: [{ href: noirCss, rel: "stylesheet" }],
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
