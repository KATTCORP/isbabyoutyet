import { expect, test } from "vitest";

import { bookingsExportFile } from "@/lib/bookings-export";
import { bookingSummary } from "@/test/adminFixtures";

test("the file is named after the course it lists, if it is one course's", () => {
  const bookings = [bookingSummary({})];

  expect(
    bookingsExportFile({ bookings, courseSlug: "mammatraning-var-2027", locale: "sv" }).filename,
  ).toBe("bokningar-mammatraning-var-2027.csv");
  expect(bookingsExportFile({ bookings, courseSlug: null, locale: "sv" }).filename).toBe(
    "bokningar.csv",
  );
});
