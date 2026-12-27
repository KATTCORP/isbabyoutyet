import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { convexQuery } from "@workspace/convex-query";
import { useAction, useMutation } from "convex/react";
import { use } from "react";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import type { BookingActions } from "@/components/admin/booking-actions";
import { CourseBookingsView } from "@/components/admin/course-bookings-view";
import { downloadTextFile } from "@/lib/download-file";
import { downloadReceipts, loadReceiptPdf } from "@/lib/download-receipts";
import { useIdlePreload } from "@/lib/use-idle-preload";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/$courseId_/bookings")({
  // All answer `null` to non-admins, whom the layout never shows this page.
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      bookings: swr(convexQuery(api.bookings.listForCourse), {
        courseId: opts.params.courseId,
      }),
      course: swr(convexQuery(api.courses.get), { id: opts.params.courseId }),
      receiptCounters: swr(convexQuery(api.bookings.receiptCounters), {}),
    });
    // The day a payment is dated by default: today, in Stockholm.
    return { ...handles, today: stockholmDate(Date.now()) };
  },
  head: () => ({ meta: [{ title: `${m.admin_bookings_title()} · ${m.app_name()}` }] }),
  component: CourseBookingsPage,
});

function CourseBookingsPage() {
  const locale = useLocale();
  const loaded = Route.useLoaderData();
  const [courseThenable] = useQuery(convexQuery(api.courses.get), loaded.course);
  const [bookingsThenable] = useQuery(convexQuery(api.bookings.listForCourse), loaded.bookings);
  const course = use(courseThenable);
  const bookings = use(bookingsThenable) ?? [];
  const [countersThenable] = useQuery(
    convexQuery(api.bookings.receiptCounters),
    loaded.receiptCounters,
  );
  const receiptCounters = use(countersThenable) ?? [];
  const markPaid = useMutation(api.bookings.markPaid);
  const cancel = useMutation(api.bookings.cancel);
  const printable = useAction(api.receipts.printable);
  useIdlePreload(loadReceiptPdf);

  if (!course) {
    return (
      <section className="space-y-4">
        <h1 className="font-display text-5xl uppercase">{m.admin_course_not_found()}</h1>
        <Link className={TEXT_LINK} to="/admin/courses">
          {m.admin_back_to_courses()}
        </Link>
      </section>
    );
  }
  const actions: BookingActions = {
    onCancel: async (bookingId) => {
      await cancel({ bookingId });
    },
    onMarkPaid: (args) => markPaid(args),
    receiptCounters,
    today: loaded.today,
  };
  return (
    <CourseBookingsView
      actions={actions}
      bookings={bookings}
      course={course}
      locale={locale}
      onDownload={downloadTextFile}
      onDownloadReceipts={async (request) => {
        await downloadReceipts(request, printable);
      }}
    />
  );
}
