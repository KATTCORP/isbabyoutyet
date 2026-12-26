import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";

import { HomeView } from "@/components/home/home-view";
import { homeShareImage, upcomingCourses } from "@/lib/og/share-courses";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { homeHead } from "@/lib/seo";
import { siteOrigin } from "@/lib/site-url";
import { useLocale } from "@/lib/use-locale";
import { getLocale } from "@/paraglide/runtime";

export const Route = createFileRoute("/")({
  component: HomePage,
  loader: async (opts) => {
    const [handles, data] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    // A course whose last class has passed shows as over: today, in Stockholm.
    const today = stockholmDate(Date.now());
    return {
      ...handles,
      // The image a shared link shows: the courses coming up, at an address
      // that changes with them (`share-courses.ts`).
      shareImage: homeShareImage(data.courses, { locale: getLocale(), today }),
      today,
      upcomingSlugs: upcomingCourses(data.courses, today).map((course) => course.slug),
    };
  },
  head: (opts) =>
    opts.loaderData
      ? homeHead(siteOrigin(), {
          image: opts.loaderData.shareImage,
          upcomingSlugs: opts.loaderData.upcomingSlugs,
        })
      : {},
});

function HomePage() {
  // Live in the browser: a course Sofie opens, or a day that fills up, shows
  // without a reload. `useLocale` re-renders the page on an in-place
  // language switch, even when the URL is unchanged.
  const loaded = Route.useLoaderData();
  const courses = usePublicCourses(loaded.courses, loaded.today);
  const locale = useLocale();
  return <HomeView courses={courses} locale={locale} />;
}
