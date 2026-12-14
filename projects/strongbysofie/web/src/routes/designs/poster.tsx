import { createFileRoute } from "@tanstack/react-router";

import posterCss from "@/components/designs/poster/poster.css?url";
import { PosterView } from "@/components/designs/poster/poster-view";
import { loadPublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/designs/poster")({
  component: PosterDesign,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      {
        href: "https://fonts.googleapis.com/css2?family=Alfa+Slab+One&display=swap",
        rel: "stylesheet",
      },
      { href: posterCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${m.design_poster_name()} · ${m.app_name()}` }],
  }),
  loader: () => loadPublicCourses(),
});

function PosterDesign() {
  const data = Route.useLoaderData();
  // Subscribing to the context locale re-renders on an in-place language switch.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <PosterView courses={data.courses} locale={locale} />;
}
