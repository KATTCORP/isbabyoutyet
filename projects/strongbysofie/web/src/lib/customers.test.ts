import { expect, test } from "vitest";

import { bookingsExportFile } from "@/lib/bookings-export";
import { customersFromBookings } from "@/lib/customers";
import { TJEJ_COURSE, bookingId, bookingSummary } from "@/test/adminFixtures";

const LATEST = bookingSummary({
  course: TJEJ_COURSE,
  createdAt: Date.parse("2027-01-14T08:00:00.000Z"),
  id: bookingId("booking-anna-2"),
  participant: { email: "anna@example.com", name: "Anna Berg", phone: "+46701740699" },
  reference: "SBSANNA3333",
});
const BEA = bookingSummary({
  createdAt: Date.parse("2027-01-13T08:00:00.000Z"),
  id: bookingId("booking-bea"),
  participant: { email: "bea@example.com", name: "Bea Berg", phone: "+46701740606" },
  reference: "SBSBEAB2222",
});
const FIRST = bookingSummary({});

test("customers are the people who booked, one per email address, the latest first", () => {
  const customers = customersFromBookings([LATEST, BEA, FIRST]);

  expect(customers.map((customer) => customer.email)).toEqual([
    "anna@example.com",
    "bea@example.com",
  ]);
  // Name and phone as on her latest booking; her bookings newest first.
  expect(customers[0]).toMatchObject({
    lastBookedAt: LATEST.createdAt,
    name: "Anna Berg",
    phone: "+46701740699",
  });
  expect(customers[0]?.bookings.map((booking) => booking.reference)).toEqual([
    "SBSANNA3333",
    "SBSANNA2222",
  ]);
  expect(customersFromBookings([])).toEqual([]);
});

test("an export of a list across courses gets its personnummer and addresses from what was fetched for it", () => {
  const file = bookingsExportFile({
    bookings: [BEA, FIRST],
    locale: "sv",
    personalData: [
      {
        address: { city: "Malmö", postalCode: "211 34", street: "Exempelgatan 1" },
        id: FIRST.id,
        personalNumber: "189001019802",
      },
    ],
  });

  expect(file.filename).toBe("bokningar.csv");
  expect(file.mimeType).toBe("text/csv;charset=utf-8");
  const [, bea, anna] = file.text.slice(1).split("\r\n");
  // Nothing was fetched for Bea: her cells are empty, never someone else's.
  expect(bea?.split(";").slice(0, 5)).toEqual(["Bea Berg", "", "", "", ""]);
  expect(anna?.split(";").slice(0, 5)).toEqual([
    "Anna Andersson",
    "18900101-9802",
    "Exempelgatan 1",
    "211 34",
    "Malmö",
  ]);
  expect(anna).toContain("Tisdagar 10:00–11:00, Torsdagar 10:00–11:00");
  expect(anna?.endsWith("Mammaträning vår")).toBe(true);
});
