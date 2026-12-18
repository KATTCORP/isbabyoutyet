import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";

import { summaryDays } from "@/lib/admin-bookings";
import type { BookingSummary } from "@/lib/admin-bookings";
import { bookingsCsv, bookingsCsvFilename } from "@/lib/bookings-csv";
import type { BookingCsvRow } from "@/lib/bookings-csv";
import { localized } from "@/lib/course-format";
import type { TextFile } from "@/lib/download-file";
import type { Locale } from "@/paraglide/runtime";

/** The personnummer and address of some bookings, as `bookings.personalData` answers them. */
type BookingPersonalData = NonNullable<FunctionReturnType<typeof api.bookings.personalData>>;

/** A list from `bookings.listAll`, and what was fetched to export it. */
export type BookingsExport = {
  readonly bookings: ReadonlyArray<BookingSummary>;
  readonly locale: Locale;
  readonly personalData: BookingPersonalData;
};

/**
 * A list of bookings across courses as a CSV file, in the order given. The
 * list itself has no personnummer and no address, so they come from
 * `personalData`; a booking it doesn't cover gets empty cells for them.
 */
export function bookingsExportFile(input: BookingsExport): TextFile {
  const rows = input.bookings.map((booking): BookingCsvRow => {
    const personal = input.personalData.find((candidate) => candidate.id === booking.id);
    return {
      amountSek: booking.amountSek,
      city: personal?.address.city ?? "",
      course: localized(booking.course.title, input.locale),
      createdAt: booking.createdAt,
      days: summaryDays(booking, input.locale),
      email:
        booking.participant.contact.kind === "email" ? booking.participant.contact.email : null,
      firstName: booking.participant.firstName,
      lastName: booking.participant.lastName,
      name: booking.participant.name,
      paidOn: booking.paidOn,
      personalNumber: personal?.personalNumber ?? null,
      postalCode: personal?.address.postalCode ?? "",
      receiptNumber: booking.receiptNumber,
      reference: booking.reference,
      status: booking.status,
      street: personal?.address.street ?? "",
    };
  });
  return {
    filename: bookingsCsvFilename(""),
    mimeType: "text/csv;charset=utf-8",
    text: bookingsCsv(rows),
  };
}
