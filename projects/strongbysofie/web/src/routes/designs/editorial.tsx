import { createFileRoute } from "@tanstack/react-router";

import editorialCss from "@/components/designs/editorial/editorial.css?url";
import { EditorialView } from "@/components/designs/editorial/editorial-view";
import { loadPublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

/** Playfair Display for the magazine voice, its small caps for captions. */
const fontsHref =
  "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400;1,700;1,900&family=Playfair+Display+SC:ital,wght@1,400&display=swap";

export const Route = createFileRoute("/designs/editorial")({
  loader: () => loadPublicCourses(),
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: fontsHref, rel: "stylesheet" },
      { href: editorialCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${m.design_editorial_page_title()} · ${m.app_name()}` }],
  }),
  component: EditorialPage,
});

function EditorialPage() {
  const data = Route.useLoaderData();
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <EditorialView courses={data.courses} locale={locale} />;
}
