import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { convexQuery } from "@workspace/convex-query";
import { use, useTransition } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AllBookingsView } from "@/components/admin/all-bookings-view";
import type { BookingFilter } from "@/components/admin/all-bookings-view";
import { BOOKING_STATUSES } from "@/lib/admin-bookings";
import { orderedCourses } from "@/lib/admin-courses";
import { bookingsExportFile } from "@/lib/bookings-export";
import { downloadTextFile } from "@/lib/download-file";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/bookings")({
  // The filter lives in the address, so a filtered list can be bookmarked
  // and the overview can link straight to "not yet paid".
  validateSearch: z.object({
    course: z.string().optional(),
    status: z.enum(BOOKING_STATUSES).optional(),
  }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      bookings: swr(convexQuery(api.bookings.listAll), {}),
      counts: swr(convexQuery(api.bookings.counts), {}),
      courses: swr(convexQuery(api.courses.listAll), {}),
    });
    // The course filter lists courses in the course list's order, which needs today.
    return { ...handles, today: stockholmDate(Date.now()) };
  },
  head: () => ({ meta: [{ title: `${m.admin_bookings_title()} · ${m.app_name()}` }] }),
  component: AllBookingsPage,
});

function AllBookingsPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const convexClient = Route.useRouteContext({ select: (context) => context.convexClient });
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const [bookingsThenable] = useQuery(convexQuery(api.bookings.listAll), loaded.bookings);
  const [coursesThenable] = useQuery(convexQuery(api.courses.listAll), loaded.courses);
  const [countsThenable] = useQuery(convexQuery(api.bookings.counts), loaded.counts);
  const spots = new Map(
    (use(countsThenable) ?? []).map((count) => [count.courseId, count.sessions] as const),
  );
  const courseOrder = orderedCourses(use(coursesThenable) ?? [], {
    spots,
    today: loaded.today,
  }).map((course) => course._id);
  const [downloading, startDownload] = useTransition();
  const filter: BookingFilter = { course: search.course ?? null, status: search.status ?? null };

  return (
    <AllBookingsView
      // `null` only for non-admins, whom the layout never shows this page.
      bookings={use(bookingsThenable) ?? []}
      courseOrder={courseOrder}
      downloading={downloading}
      filter={filter}
      locale={locale}
      onDownload={(bookings) => {
        startDownload(async () => {
          // The list has no personnummer and no address; they are fetched
          // for the export, and only for the bookings in it.
          const personalData = await convexClient
            .query(api.bookings.personalData, { bookingIds: bookings.map((booking) => booking.id) })
            .catch(() => null);
          if (personalData === null) {
            toast.error(m.admin_bookings_download_failed());
            return;
          }
          downloadTextFile(bookingsExportFile({ bookings, locale, personalData }));
        });
      }}
      onFilter={(next) => {
        void navigate({
          replace: true,
          search: { course: next.course ?? undefined, status: next.status ?? undefined },
        });
      }}
    />
  );
}
