import { summaryDays } from "@/lib/admin-bookings";
import type { BookingSummary } from "@/lib/admin-bookings";
import { bookingsCsv, bookingsCsvFilename } from "@/lib/bookings-csv";
import type { BookingCsvRow } from "@/lib/bookings-csv";
import { localized } from "@/lib/course-format";
import type { TextFile } from "@/lib/download-file";
import type { Locale } from "@/paraglide/runtime";

/** A list from `bookings.listAll`, to export. */
export type BookingsExport = {
  readonly bookings: ReadonlyArray<BookingSummary>;
  /** The course they are all of, for the file's name; `null` for bookings across courses. */
  readonly courseSlug: string | null;
  readonly locale: Locale;
};

/** A list of bookings across courses as a CSV file, in the order given. */
export function bookingsExportFile(input: BookingsExport): TextFile {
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
    receiptNumber: booking.receiptNumber,
    reference: booking.reference,
    status: booking.status,
  }));
  return {
    filename: bookingsCsvFilename(input.courseSlug ?? ""),
    mimeType: "text/csv;charset=utf-8",
    text: bookingsCsv(rows),
  };
}
