import { load, swr } from "@raf-query/react";
import { createFileRoute, notFound, redirect, useRouter } from "@tanstack/react-router";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { useConvex } from "convex/react";

import { BookingPageView } from "@/components/booking/booking-page-view";
import { book, publicCourseQuery, usePublicCourse } from "@/lib/bookings";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { courseShare } from "@/lib/og/share-courses";
import { noIndexMeta } from "@/lib/robots";
import { courseShareMeta } from "@/lib/seo";
import { siteOrigin } from "@/lib/site-url";
import { showTestAddresses } from "@/lib/test-addresses";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

export const Route = createFileRoute("/book/$slug")({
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
        href: `/book/${encodeURIComponent(data.course.slug)}${opts.location.searchStr}`,
        statusCode: 308,
      });
    }
    // A course whose last class has passed says the round is over: today, in Stockholm.
    const today = stockholmDate(Date.now());
    return {
      ...handles,
      // A shared link shows the course's own image, at an address that changes with it.
      share: courseShare(data.course, { locale: getLocale(), today }),
      today,
    };
  },
  head: (opts) => ({
    meta: [
      { title: `${m.book_meta_title()} · ${m.app_name()}` },
      ...noIndexMeta(),
      ...(opts.loaderData ? courseShareMeta(siteOrigin(), opts.loaderData.share) : []),
    ],
  }),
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
