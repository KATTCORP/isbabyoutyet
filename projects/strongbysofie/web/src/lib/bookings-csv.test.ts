import { expect, test } from "vitest";

import { bookingsCsv, bookingsCsvFilename } from "@/lib/bookings-csv";
import type { BookingCsvRow } from "@/lib/bookings-csv";

function row(overrides: Partial<BookingCsvRow>): BookingCsvRow {
  return {
    amountSek: 1650,
    city: "Malmö",
    course: "Mammaträning vår",
    createdAt: Date.parse("2027-01-12T09:30:00.000Z"),
    days: "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00",
    email: "anna@example.com",
    firstName: "Anna",
    lastName: "Andersson",
    name: "Anna Andersson",
    paidOn: null,
    personalNumber: "189001019802",
    postalCode: "211 34",
    receiptNumber: null,
    reference: "NA2222",
    status: "invoiced",
    street: "Exempelgatan 1",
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
    "Personnummer",
    "Gatuadress",
    "Postnummer",
    "Ort",
    "E-post",
    "Dagar",
    "Belopp (kr)",
    "Bokningsnummer",
    "Status",
    "Bokad",
    "Kvittonummer",
    "Betald",
    "Kurs",
  ]);
  expect(first?.split(";")).toHaveLength(16);
  expect(second).toContain("Bea Berg");
  expect(rest).toBe("");
});

test("a row is semicolon-separated, Fortnox's customer columns first, with the personnummer and dates as they are written", () => {
  const [, line] = lines(
    bookingsCsv([row({ paidOn: "2027-01-14", receiptNumber: "SBS-2027-0001", status: "paid" })]),
  );

  expect(line).toBe(
    [
      "Anna Andersson",
      "Anna",
      "Andersson",
      "18900101-9802",
      "Exempelgatan 1",
      "211 34",
      "Malmö",
      "anna@example.com",
      "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00",
      "1650",
      "NA2222",
      "Betald",
      "2027-01-12",
      "SBS-2027-0001",
      "2027-01-14",
      "Mammaträning vår",
    ].join(";"),
  );
});

test("a personnummer that couldn't be opened, no email, and an unpaid booking leave their cells empty", () => {
  const [, line] = lines(bookingsCsv([row({ email: null, personalNumber: null })]));

  expect(line?.split(";")[3]).toBe("");
  expect(line?.split(";")[7]).toBe("");
  expect(line?.split(";").slice(13, 15)).toEqual(["", ""]);
});

test("a booking made before the form asked for first and last name apart has its full name only", () => {
  const [, line] = lines(bookingsCsv([row({ firstName: null, lastName: null })]));

  expect(line?.split(";").slice(0, 4)).toEqual(["Anna Andersson", "", "", "18900101-9802"]);
});

test("a semicolon, a quote and a line break are quoted, with quotes doubled", () => {
  const [, ...rest] = lines(
    bookingsCsv([row({ city: 'Malmö "city"', name: "Andersson; Anna", street: "Gatan 1\nlgh 2" })]),
  );
  const line = rest.join("\r\n");

  expect(line).toContain('"Andersson; Anna";');
  expect(line).toContain(';"Gatan 1\nlgh 2";');
  expect(line).toContain(';"Malmö ""city""";');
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

test("the file is named after what it lists", () => {
  expect(bookingsCsvFilename("mammatraning-var-2027")).toBe("bokningar-mammatraning-var-2027.csv");
  expect(bookingsCsvFilename("Tjejpasset höst")).toBe("bokningar-tjejpasset-host.csv");
  expect(bookingsCsvFilename("")).toBe("bokningar.csv");
});
