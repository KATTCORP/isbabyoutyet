import type { BookingStatus } from "@strongbysofie/backend/src/bookings";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";

import { bookingStatusLabel, personalNumberLabel } from "@/lib/admin-bookings";
import { m } from "@/paraglide/messages";

/**
 * The admin's bookings as a CSV file, for Sofie's Fortnox customer import
 * (name, then first and last name apart, personnummer, street, postal code,
 * city and email first, in the order her booking form asks them) and her own overview: semicolon-separated with a byte order mark, which is
 * what Excel in Swedish opens as columns with å, ä and ö intact.
 */

/** One booking, as a row of the file. */
export type BookingCsvRow = {
  readonly amountSek: number;
  readonly city: string;
  /** The course's name, for a file that mixes courses. */
  readonly course: string;
  /** When it was booked, in ms. */
  readonly createdAt: number;
  /** The days booked, already worded: "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00". */
  readonly days: string;
  /** `null` for a booking made without one: its cell is empty. */
  readonly email: string | null;
  /** `null` for a booking made before the form asked for it apart: its cell is empty. */
  readonly firstName: string | null;
  /** `null` like `firstName`. */
  readonly lastName: string | null;
  /** The full name, "First Last". */
  readonly name: string;
  /** `YYYY-MM-DD`; `null` unless paid. */
  readonly paidOn: string | null;
  /** Twelve digits; `null` when it couldn't be opened. */
  readonly personalNumber: string | null;
  readonly postalCode: string;
  readonly receiptNumber: string | null;
  readonly reference: string;
  readonly status: BookingStatus;
  readonly street: string;
};

const SEPARATOR = ";";
const BYTE_ORDER_MARK = "\uFEFF";

/** A spreadsheet reads a cell that starts with one of these as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * One cell, safe to open in a spreadsheet. Text that would be read as a
 * formula gets a leading apostrophe, which makes it plain text; a cell with
 * the separator, a quote or a line break is quoted, with its quotes doubled.
 */
function cell(value: string) {
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function line(cells: ReadonlyArray<string>) {
  return cells.map((value) => cell(value)).join(SEPARATOR);
}

/**
 * The whole file as text: a header and one line per booking, in the order
 * given, with CRLF line ends. Amounts are whole kronor and dates
 * `YYYY-MM-DD`, so a spreadsheet reads them as numbers and dates.
 */
export function bookingsCsv(rows: ReadonlyArray<BookingCsvRow>) {
  const header = line([
    m.admin_csv_name(),
    m.admin_csv_first_name(),
    m.admin_csv_last_name(),
    m.admin_csv_personal_number(),
    m.admin_csv_street(),
    m.admin_csv_postal_code(),
    m.admin_csv_city(),
    m.admin_csv_email(),
    m.admin_csv_days(),
    m.admin_csv_amount(),
    m.admin_csv_reference(),
    m.admin_csv_status(),
    m.admin_csv_booked_on(),
    m.admin_csv_receipt_number(),
    m.admin_csv_paid_on(),
    m.admin_csv_course(),
  ]);
  const lines = rows.map((row) =>
    line([
      row.name,
      row.firstName ?? "",
      row.lastName ?? "",
      row.personalNumber === null ? "" : personalNumberLabel(row.personalNumber),
      row.street,
      row.postalCode,
      row.city,
      row.email ?? "",
      row.days,
      String(row.amountSek),
      row.reference,
      bookingStatusLabel(row.status),
      stockholmDate(row.createdAt),
      row.receiptNumber ?? "",
      row.paidOn ?? "",
      row.course,
    ]),
  );
  return `${BYTE_ORDER_MARK}${[header, ...lines].join("\r\n")}\r\n`;
}

/** `bokningar-mammatraning-var-2027.csv`: the file's name, from what it lists. */
export function bookingsCsvFilename(what: string) {
  const slug = what
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
  return slug === "" ? "bokningar.csv" : `bokningar-${slug}.csv`;
}
