import { createFileRoute } from "@tanstack/react-router";

import noirCss from "@/components/designs/noir/noir.css?url";
import { HomeView } from "@/components/home/home-view";
import { homeLinks, homeMeta, homeScripts } from "@/lib/seo";
import { siteOrigin } from "@/lib/site-url";

const GOOGLE_FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&family=Jost:wght@400;500;600&family=Mr+Dafoe&display=swap";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({
    links: [
      { href: "https://fonts.googleapis.com", rel: "preconnect" },
      { crossOrigin: "anonymous", href: "https://fonts.gstatic.com", rel: "preconnect" },
      { href: GOOGLE_FONTS_CSS, rel: "stylesheet" },
      { href: noirCss, rel: "stylesheet" },
      ...homeLinks(siteOrigin()),
    ],
    meta: [...homeMeta(siteOrigin())],
    scripts: [...homeScripts(siteOrigin())],
  }),
});

function HomePage() {
  // Subscribing to the context locale re-renders the page on an in-place
  // language switch, even when the URL is unchanged.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <HomeView locale={locale} />;
}
