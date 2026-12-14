import { createFileRoute } from "@tanstack/react-router";

import zineCss from "@/components/designs/zine/zine.css?url";
import { ZineView } from "@/components/designs/zine/zine-view";
import { loadPublicCourses } from "@/lib/public-courses";
import { m } from "@/paraglide/messages";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Permanent+Marker&family=Space+Mono:wght@400;700&display=swap";

export const Route = createFileRoute("/designs/zine")({
  component: ZinePage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: zineCss, rel: "stylesheet" },
    ],
    meta: [{ title: `${m.design_zine_name()} · ${m.app_name()}` }],
  }),
  loader: () => loadPublicCourses(),
});

function ZinePage() {
  const data = Route.useLoaderData();
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <ZineView courses={data.courses} locale={locale} />;
}
