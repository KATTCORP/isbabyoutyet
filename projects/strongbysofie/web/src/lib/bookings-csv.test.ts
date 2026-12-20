import { expect, test } from "vitest";

import { bookingsCsv, bookingsCsvFilename } from "@/lib/bookings-csv";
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
    "Dagar",
    "Belopp (kr)",
    "Bokningsnummer",
    "Status",
    "Bokad",
    "Kvittonummer",
    "Betald",
    "Kurs",
  ]);
  expect(first?.split(";")).toHaveLength(12);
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

  expect(line?.split(";").slice(9, 11)).toEqual(["", ""]);
});

test("a booking made before the form asked for first and last name apart has its full name only", () => {
  const [, line] = lines(bookingsCsv([row({ firstName: null, lastName: null })]));

  expect(line?.split(";").slice(0, 4)).toEqual(["Anna Andersson", "", "", "anna@example.com"]);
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

test("the file is named after what it lists", () => {
  expect(bookingsCsvFilename("mammatraning-var-2027")).toBe("bokningar-mammatraning-var-2027.csv");
  expect(bookingsCsvFilename("Tjejpasset höst")).toBe("bokningar-tjejpasset-host.csv");
  expect(bookingsCsvFilename("")).toBe("bokningar.csv");
});
