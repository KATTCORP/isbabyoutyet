import { load, swr } from "@raf-query/react";
import {
  createFileRoute,
  notFound,
  redirect,
  useLocation,
  useRouter,
} from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { useAction } from "convex/react";

import { BookingPageView } from "@/components/booking/booking-page-view";
import { DAYS_HASH } from "@/lib/booking-days";
import { publicCourseQuery, usePublicCourse } from "@/lib/bookings";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { noIndexMeta } from "@/lib/robots";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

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
      throw redirect({
        // Not kept by browsers: a slug renamed back would loop.
        headers: { "Cache-Control": "no-store" },
        href: `/book/${encodeURIComponent(data.course.slug)}${opts.location.searchStr}`,
        statusCode: 308,
      });
    }
    return handles;
  },
  head: () => ({
    meta: [{ title: `${m.book_meta_title()} · ${m.app_name()}` }, ...noIndexMeta()],
  }),
  component: BookingPage,
});

function BookingPage() {
  const locale = useLocale();
  const router = useRouter();
  // Live in the browser: the places left count down while the form is open.
  const course = usePublicCourse(Route.useLoaderData().course);
  // An action: it answers once the confirmation email is accepted.
  const startBooking = useAction(api.bookings.start);
  // Never on the server (a hash isn't sent), and it changes no markup.
  const hash = useLocation({ select: (location) => location.hash });

  // Gone since the page loaded (an admin deleted or unpublished it).
  if (!course) {
    throw notFound();
  }
  return (
    <BookingPageView
      course={course}
      focusDays={hash === DAYS_HASH}
      locale={locale}
      onBook={async (args) => {
        const booked = await startBooking(args);
        // The booking's own page replaces the form, so "back" doesn't offer
        // to send it again and a reload keeps the confirmation.
        await router.navigate({
          params: { token: booked.accessToken },
          replace: true,
          to: "/booking/$token",
        });
      }}
      testData={hasDemoLogin}
    />
  );
}
