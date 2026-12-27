import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { bookingsExportFile, downloadBookings } from "@/lib/bookings-export";
import type { BookingsExport } from "@/lib/bookings-export";
import { m } from "@/paraglide/messages";
import { bookingSummary } from "@/test/adminFixtures";

const LIST: BookingsExport = {
  bookings: [bookingSummary({})],
  locale: "sv",
  scope: { course: "mammatraning-var-2027", status: "booked" },
};

test("the file is named after the filters and its content: the same again, another when it changes", async () => {
  const { filename } = await bookingsExportFile(LIST);

  expect(filename).toMatch(/^bokningar-mammatraning-var-2027-obetalda-[0-9a-f]{6}\.csv$/);
  expect((await bookingsExportFile(LIST)).filename).toBe(filename);
  const changed = await bookingsExportFile({
    ...LIST,
    bookings: [bookingSummary({ amountSek: 1 })],
  });
  expect(changed.filename).toMatch(/^bokningar-mammatraning-var-2027-obetalda-[0-9a-f]{6}\.csv$/);
  expect(changed.filename).not.toBe(filename);
});

test("when the file can't be made, it says so and doesn't reject", async () => {
  using _digest = vi.spyOn(crypto.subtle, "digest").mockRejectedValue(new Error("No digest"));
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");

  await downloadBookings(LIST);

  expect(failed).toHaveBeenCalledWith(m.admin_bookings_csv_failed());
});
