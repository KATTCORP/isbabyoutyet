import { createFileRoute } from "@tanstack/react-router";

import kineticCss from "@/components/designs/kinetic/kinetic.css?url";
import { KineticView } from "@/components/designs/kinetic/kinetic-view";
import { loadPublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/designs/kinetic")({
  component: KineticDesign,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      {
        // A digital-clock face for the round timers.
        href: "https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap",
        rel: "stylesheet",
      },
      { href: kineticCss, rel: "stylesheet" },
    ],
    meta: [{ title: m.design_kinetic_meta_title() }],
  }),
  loader: () => loadPublicCourses(),
});

function KineticDesign() {
  const data = Route.useLoaderData();
  // Subscribing to the context locale re-renders on an in-place language switch.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <KineticView courses={data.courses} locale={locale} />;
}
