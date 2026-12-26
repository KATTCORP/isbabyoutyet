import { load, swr } from "@raf-query/react";
import { createFileRoute, notFound, redirect, useRouter } from "@tanstack/react-router";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { useConvex } from "convex/react";

import { BookingPageView } from "@/components/booking/booking-page-view";
import { searchLocale } from "@/lib/address-locale";
import { book, publicCourseQuery, usePublicCourse } from "@/lib/bookings";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { courseShare } from "@/lib/og/share-courses";
import { closedOnceEnded } from "@/lib/public-courses";
import { noIndexMeta } from "@/lib/robots";
import { courseHead } from "@/lib/seo";
import { bookPath, siteOrigin } from "@/lib/site-url";
import { showTestAddresses } from "@/lib/test-addresses";
import { useLocale } from "@/lib/use-locale";
import { getLocale } from "@/paraglide/runtime";

export const Route = createFileRoute("/book/$slug")({
  loaderDeps: (opts) => ({ lang: searchLocale(opts.search) }),
  // `$slug` is the course's id, its slug or an old one (`getPublicByRef`).
  // A draft, deleted or unknown course is a 404, and anything but the
  // current slug a permanent redirect to it with the query kept, both
  // decided here in the loader (never an awaited `beforeLoad`).
  loader: async (opts) => {
    const [handles, data] = await load(opts.context.queryClient, {
      course: swr(publicCourseQuery, { ref: opts.params.slug }),
    });
    if (!data.course) {
      throw notFound();
    }
    if (data.course.slug !== opts.params.slug) {
      // Cached as `cdn-cache.ts` says: on the CDN until the course changes, never by browsers.
      throw redirect({
        href: `${bookPath(data.course.slug)}${opts.location.searchStr}`,
        statusCode: 308,
      });
    }
    // A course whose last class has passed says the round is over: today, in Stockholm.
    const today = stockholmDate(Date.now());
    const headCourse = closedOnceEnded(data.course, today);
    return {
      ...handles,
      headCourse,
      // Its title, words and image in search results and shared links. Made
      // here, so the browser doesn't format its dates and prices again.
      share: courseShare(headCourse, { locale: getLocale(), today }),
      today,
    };
  },
  // Not found, or not loaded: nothing for a search engine to list.
  head: (opts) =>
    opts.loaderData
      ? courseHead(siteOrigin(), {
          course: opts.loaderData.headCourse,
          locale: getLocale(),
          share: opts.loaderData.share,
        })
      : { meta: noIndexMeta() },
  component: BookingPage,
});

function BookingPage() {
  const locale = useLocale();
  const router = useRouter();
  // Live in the browser: the places left count down while the form is open.
  const loaded = Route.useLoaderData();
  const course = usePublicCourse(loaded.course, loaded.today);
  const convex = useConvex();

  // Gone since the page loaded (an admin deleted or unpublished it).
  if (!course) {
    throw notFound();
  }
  return (
    <BookingPageView
      course={course}
      locale={locale}
      onBook={async (args) => await book(args, { convex, router })}
      testAddresses={showTestAddresses}
      testData={hasDemoLogin}
    />
  );
}
