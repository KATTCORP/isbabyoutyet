import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import editorialCss from "@/components/designs/editorial/editorial.css?url";
import { EditorialView } from "@/components/designs/editorial/editorial-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";
import { designName } from "@/lib/designs";

/** Playfair Display for the magazine voice, its small caps for captions. */
const fontsHref =
  "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400;1,700;1,900&family=Playfair+Display+SC:ital,wght@1,400&display=swap";

/** A script face for the signature under Sofie's letter: only those five letters. */
const signatureFontHref =
  "https://fonts.googleapis.com/css2?family=Mrs+Saint+Delafield&text=Sofie&display=swap";

export const Route = createFileRoute("/designs/editorial")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: fontsHref, rel: "stylesheet" },
      { href: signatureFontHref, rel: "stylesheet" },
      { href: editorialCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${designName("editorial")} · ${m.app_name()}` }],
  }),
  component: EditorialPage,
});

function EditorialPage() {
  const courses = usePublicCourses(Route.useLoaderData().courses);
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <EditorialView courses={courses} locale={locale} />;
}
