import { expect, test } from "vitest";

import { bookingsExportFile } from "@/lib/bookings-export";
import { customersFromBookings } from "@/lib/customers";
import type { ExportScope } from "@/lib/export-filename";
import { TJEJ_COURSE, bookingId, bookingSummary } from "@/test/adminFixtures";

const LATEST = bookingSummary({
  course: TJEJ_COURSE,
  createdAt: Date.parse("2027-01-14T08:00:00.000Z"),
  id: bookingId("booking-anna-2"),
  participant: {
    email: "anna@example.com",
    firstName: "Anna",
    lastName: "Berg",
    name: "Anna Berg",
    phone: null,
  },
  reference: "NA3333",
});
const BEA = bookingSummary({
  createdAt: Date.parse("2027-01-13T08:00:00.000Z"),
  id: bookingId("booking-bea"),
  participant: {
    email: "bea@example.com",
    firstName: "Bea",
    lastName: "Berg",
    name: "Bea Berg",
    phone: null,
  },
  reference: "AB2222",
});
const FIRST = bookingSummary({});

const ALL: ExportScope = { course: null, status: null };

test("customers are the people who booked, one per email address, the latest first", () => {
  const customers = customersFromBookings([LATEST, BEA, FIRST]);

  expect(customers.map((customer) => customer.email)).toEqual([
    "anna@example.com",
    "bea@example.com",
  ]);
  // Name as on her latest booking; her bookings newest first.
  expect(customers[0]).toMatchObject({
    lastBookedAt: LATEST.createdAt,
    name: "Anna Berg",
  });
  expect(customers[0]?.bookings.map((booking) => booking.reference)).toEqual(["NA3333", "NA2222"]);
  expect(customersFromBookings([])).toEqual([]);
});

test("an export of a list across courses has a line per booking, in the order given", async () => {
  const file = await bookingsExportFile({
    bookings: [BEA, FIRST],
    locale: "sv",
    scope: ALL,
  });

  expect(file.filename).toMatch(/^bokningar-[0-9a-f]{6}\.csv$/);
  expect(file.mimeType).toBe("text/csv;charset=utf-8");
  const [, bea, anna] = file.text.slice(1).split("\r\n");
  expect(bea?.split(";").slice(0, 4)).toEqual(["Bea Berg", "Bea", "Berg", "bea@example.com"]);
  expect(anna?.split(";").slice(0, 4)).toEqual([
    "Anna Andersson",
    "Anna",
    "Andersson",
    "anna@example.com",
  ]);
  expect(anna).toContain("Tisdagar 10:00–11:00, Torsdagar 10:00–11:00");
  expect(anna?.endsWith("Mammaträning vår")).toBe(true);
});

test("a booking made before the form asked for first and last name apart still lists and exports", async () => {
  const old = bookingSummary({
    participant: {
      email: "anna@example.com",
      firstName: null,
      lastName: null,
      name: "Anna Andersson",
      phone: null,
    },
  });

  expect(customersFromBookings([old]).map((customer) => customer.name)).toEqual(["Anna Andersson"]);
  const file = await bookingsExportFile({ bookings: [old], locale: "sv", scope: ALL });
  const [, line] = file.text.slice(1).split("\r\n");
  expect(line?.split(";").slice(0, 3)).toEqual(["Anna Andersson", "", ""]);
});
