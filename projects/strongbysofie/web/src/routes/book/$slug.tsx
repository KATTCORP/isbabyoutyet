import { load, swr } from "@raf-query/react";
import { createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { useMutation } from "convex/react";

import { BookingPageView } from "@/components/booking/booking-page-view";
import noirCss from "@/components/designs/noir/noir.css?url";
import { publicCourseQuery, usePublicCourse } from "@/lib/bookings";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { noIndexMeta } from "@/lib/robots";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/book/$slug")({
  // A draft, deleted or unknown course is a 404, decided here in the loader
  // (never an awaited `beforeLoad`).
  loader: async (opts) => {
    const [handles, data] = await load(opts.context.queryClient, {
      course: swr(publicCourseQuery, { slug: opts.params.slug }),
    });
    if (!data.course) {
      throw notFound();
    }
    return handles;
  },
  head: () => ({
    links: [{ href: noirCss, rel: "stylesheet" }],
    meta: [{ title: `${m.book_meta_title()} · ${m.app_name()}` }, ...noIndexMeta()],
  }),
  component: BookingPage,
});

function BookingPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const router = useRouter();
  // Live in the browser: the places left count down while the form is open.
  const course = usePublicCourse(Route.useLoaderData().course);
  const startBooking = useMutation(api.bookings.start);

  // Gone since the page loaded (an admin deleted or unpublished it).
  if (!course) {
    throw notFound();
  }
  return (
    <BookingPageView
      course={course}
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
