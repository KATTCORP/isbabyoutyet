import { expect, test } from "vitest";

import { bookingsCsv } from "@/lib/bookings-csv";
import type { BookingCsvRow } from "@/lib/bookings-csv";

function row(overrides: Partial<BookingCsvRow>): BookingCsvRow {
  return {
    amountSek: 1650,
    course: "Mammaträning vår",
    createdAt: Date.parse("2027-01-12T09:30:00.000Z"),
    days: "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00",
    email: "anna@example.com",
    firstName: "Anna",
    lastName: "Andersson",
    name: "Anna Andersson",
    paidOn: null,
    phone: "+46701740605",
    receiptNumber: null,
    reference: "NA2222",
    status: "booked",
    ...overrides,
  };
}

/** The file's lines without the byte order mark. */
function lines(csv: string) {
  return csv.slice(1).split("\r\n");
}

test("the file starts with a byte order mark and a header, and has one line per booking", () => {
  const csv = bookingsCsv([row({}), row({ name: "Bea Berg", reference: "AB2222" })]);

  expect(csv.charCodeAt(0)).toBe(0xfe_ff);
  expect(csv.endsWith("\r\n")).toBe(true);
  const [header, first, second, rest] = lines(csv);
  expect(header?.split(";")).toEqual([
    "Namn",
    "Förnamn",
    "Efternamn",
    "E-post",
    "Telefon",
    "Dagar",
    "Belopp (kr)",
    "Bokningsnummer",
    "Status",
    "Bokad",
    "Kvittonummer",
    "Betald",
    "Kurs",
  ]);
  expect(first?.split(";")).toHaveLength(13);
  expect(second).toContain("Bea Berg");
  expect(rest).toBe("");
});

test("a row is semicolon-separated, who booked first, with the dates as they are written", () => {
  const [, line] = lines(
    bookingsCsv([row({ paidOn: "2027-01-14", receiptNumber: "2027-001", status: "paid" })]),
  );

  expect(line).toBe(
    [
      "Anna Andersson",
      "Anna",
      "Andersson",
      "anna@example.com",
      "070-174 06 05",
      "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00",
      "1650",
      "NA2222",
      "Betald",
      "2027-01-12",
      "2027-001",
      "2027-01-14",
      "Mammaträning vår",
    ].join(";"),
  );
});

test("an unpaid booking leaves its receipt number and payment date empty", () => {
  const [, line] = lines(bookingsCsv([row({})]));

  expect(line?.split(";").slice(10, 12)).toEqual(["", ""]);
});

test("a booking made before the form asked for first and last name apart has its full name only", () => {
  const [, line] = lines(bookingsCsv([row({ firstName: null, lastName: null })]));

  expect(line?.split(";").slice(0, 4)).toEqual(["Anna Andersson", "", "", "anna@example.com"]);
});

test("a phone number is text in a spreadsheet, and empty when not given", () => {
  const phoneOf = (phone: string | null) => lines(bookingsCsv([row({ phone })]))[1]?.split(";")[4];

  // Excel shows the apostrophe of a guarded cell, so a Swedish mobile is written without its "+".
  expect(phoneOf("+46701740605")).toBe("070-174 06 05");
  expect(phoneOf("+447700900123")).toBe("'+447700900123");
  expect(phoneOf(null)).toBe("");
});

test("a semicolon, a quote and a line break are quoted, with quotes doubled", () => {
  const [, ...rest] = lines(
    bookingsCsv([
      row({ course: 'Mamma "vår"', days: "Tisdagar\nTorsdagar", name: "Andersson; Anna" }),
    ]),
  );
  const line = rest.join("\r\n");

  expect(line).toContain('"Andersson; Anna";');
  expect(line).toContain(';"Tisdagar\nTorsdagar";');
  expect(line).toContain(';"Mamma ""vår"""');
});

test.each(["=1+1", "+cmd", "-2+3", "@SUM(A1)", "\tTab", "\rReturn"])(
  "a cell starting like a formula (%j) is made plain text",
  (name) => {
    const cell = bookingsCsv([row({ name })])
      .slice(1)
      .split("\r\n")
      .slice(1)
      .join("\r\n");

    expect(cell.startsWith(`'${name}`) || cell.startsWith(`"'${name}`)).toBe(true);
  },
);
