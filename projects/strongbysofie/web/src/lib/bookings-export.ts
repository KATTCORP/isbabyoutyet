import { captureError } from "@workspace/sentry/browser";
import { toast } from "sonner";

import { summaryDays } from "@/lib/admin-bookings";
import type { BookingSummary } from "@/lib/admin-bookings";
import { bookingsCsv } from "@/lib/bookings-csv";
import type { BookingCsvRow } from "@/lib/bookings-csv";
import { localized } from "@/lib/course-format";
import { downloadTextFile } from "@/lib/download-file";
import type { TextFile } from "@/lib/download-file";
import { exportFilename } from "@/lib/export-filename";
import type { ExportScope } from "@/lib/export-filename";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A list from `bookings.listAll`, to export. */
export type BookingsExport = {
  readonly bookings: ReadonlyArray<BookingSummary>;
  readonly locale: Locale;
  /** For the file's name. */
  readonly scope: ExportScope;
};

/**
 * A list of bookings across courses as a CSV file, in the order given.
 *
 * @internal Exported for tests.
 */
export async function bookingsExportFile(input: BookingsExport): Promise<TextFile> {
  const rows = input.bookings.map((booking): BookingCsvRow => ({
    amountSek: booking.amountSek,
    course: localized(booking.course.title, input.locale),
    createdAt: booking.createdAt,
    days: summaryDays(booking, input.locale),
    email: booking.participant.email,
    firstName: booking.participant.firstName,
    lastName: booking.participant.lastName,
    name: booking.participant.name,
    paidOn: booking.paidOn,
    phone: booking.participant.phone,
    receiptNumber: booking.receiptNumber,
    reference: booking.reference,
    status: booking.status,
  }));
  const text = bookingsCsv(rows);
  return {
    filename: await exportFilename("bokningar", { content: text, scope: input.scope }),
    mimeType: "text/csv;charset=utf-8",
    text,
  };
}

/** Saves the list as a CSV file. Whatever goes wrong saves no file and says so in a toast. Never rejects. */
export async function downloadBookings(input: BookingsExport) {
  try {
    downloadTextFile(await bookingsExportFile(input));
  } catch (error) {
    captureError(error);
    toast.error(m.admin_bookings_csv_failed());
  }
}
