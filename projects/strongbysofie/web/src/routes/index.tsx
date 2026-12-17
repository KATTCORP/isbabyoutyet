import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import { convexQuery } from "@workspace/convex-query";
import { use } from "react";

import noirCss from "@/components/designs/noir/noir.css?url";
import { HomeView } from "@/components/home/home-view";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { homeLinks, homeMeta, homeScripts } from "@/lib/seo";
import { siteOrigin } from "@/lib/site-url";
import { useLocale } from "@/lib/use-locale";

/** The default venue (`venues.getDefault`): where the page says the classes are. */
const defaultVenueQuery = convexQuery(api.venues.getDefault);

export const Route = createFileRoute("/")({
  loader: async (opts) => {
    const [handles, data] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
      defaultVenue: swr(defaultVenueQuery, {}),
    });
    // The structured data in the head is written from this snapshot; a
    // deployment without a venue yet says Malmö Muay Thai, where Sofie trains.
    return { ...handles, venue: data.defaultVenue ?? MALMO_MUAY_THAI };
  },
  head: (opts) => ({
    links: [{ href: noirCss, rel: "stylesheet" }, ...homeLinks(siteOrigin())],
    meta: [...homeMeta(siteOrigin())],
    scripts: [...homeScripts(siteOrigin(), opts.loaderData?.venue ?? MALMO_MUAY_THAI)],
  }),
  component: HomePage,
});

function HomePage() {
  // Live in the browser: a course Sofie opens, or a day that fills up, shows
  // without a reload. `useLocale` re-renders the page on an in-place
  // language switch, even when the URL is unchanged.
  const handles = Route.useLoaderData();
  const courses = usePublicCourses(handles.courses);
  const [venueThenable] = useQuery(defaultVenueQuery, handles.defaultVenue);
  const venue = use(venueThenable) ?? MALMO_MUAY_THAI;
  const locale = useLocale();
  return <HomeView courses={courses} locale={locale} venue={venue} />;
}
