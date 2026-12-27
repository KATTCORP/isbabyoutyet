import { convexTest } from "convex-test";
import type { TestConvex } from "convex-test";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";
import { DEMO_SELLER } from "../src/demoData";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { modules, registerComponents, signedInUser } from "./test.setup";

type Backend = Awaited<ReturnType<typeof signedInUser>>;
type Booking = NonNullable<FunctionReturnType<typeof api.bookings.listAll>>[number];

type DemoBackend = {
  readonly admin: Backend;
  readonly bookings: ReadonlyArray<Booking>;
  /** The paid booking listed first. */
  readonly first: Booking;
  readonly paid: ReadonlyArray<Booking>;
  readonly t: TestConvex<typeof schema>;
};

/** The demo data (11 paid bookings, `2026-062` to `2026-072`, and one let in free) and an admin. */
async function setup(): Promise<DemoBackend> {
  const t = convexTest(schema, modules);
  registerComponents(t);
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  // Newest first, as the bookings page has them.
  const bookings = (await admin.query(api.bookings.listAll, {})) ?? [];
  const paid = bookings.filter((booking) => booking.status === "paid");
  const [first] = paid;
  if (!first) {
    throw new Error("expected paid demo bookings");
  }
  return { admin, bookings, first, paid, t };
}

function row(receipt: { rows: Array<{ label: string; value: string }> }, label: string) {
  return receipt.rows.find((candidate) => candidate.label === label)?.value;
}

test("an admin gets every receipt once, in the order asked for, each in the language it was emailed in", async () => {
  const { admin, paid } = await setup();

  const receipts = await admin.action(api.receipts.printable, {
    bookingIds: [...paid, ...paid].map((booking) => booking.id),
  });

  expect(receipts).toHaveLength(11);
  expect(receipts.map((receipt) => receipt.number)).toEqual(
    paid.map((booking) => booking.receiptNumber),
  );
  const alva = receipts.find((receipt) => receipt.number === "2026-062");
  const chloe = receipts.find((receipt) => receipt.number === "2026-064");
  expect(alva).toMatchObject({ heading: "Kvitto", locale: "sv", paidOn: "2026-10-20" });
  expect(chloe).toMatchObject({ heading: "Receipt", locale: "en" });
  expect(chloe && row(chloe, "Buyer")).toBe("Chloe Sample");
  expect(alva && row(alva, "Köpare")).toBe("Alva Testsson");
  // Sealed in the database, readable on the receipt.
  expect(alva && row(alva, "Organisationsnummer")).toBe(DEMO_SELLER.organisationNumber);
  // The email's own "this email is your receipt" isn't for a PDF.
  expect(JSON.stringify(receipts)).not.toMatch(/mejl|email/i);
});

test("a deleted course's receipts are still there", async () => {
  const { admin, first } = await setup();
  await admin.mutation(api.courses.remove, { id: first.course.id });

  const receipts = await admin.action(api.receipts.printable, { bookingIds: [first.id] });

  expect(receipts.map((receipt) => receipt.number)).toEqual([first.receiptNumber]);
});

test("only admins get receipts", async () => {
  const { first, t } = await setup();
  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const args: FunctionArgs<typeof api.receipts.printable> = { bookingIds: [first.id] };

  await expect(t.action(api.receipts.printable, args)).rejects.toThrow("Not authenticated");
  await expect(visitor.action(api.receipts.printable, args)).rejects.toThrow("Not authorized");
});

test("a booking without a receipt fails the whole download, and so do too many at once", async () => {
  const { admin, bookings, first } = await setup();
  // A booking let in for free has none: nothing was sold.
  for (const status of ["booked", "free", "cancelled"] as const) {
    const other = bookings.find((booking) => booking.status === status);
    if (!other) {
      throw new Error(`expected a ${status} demo booking`);
    }
    await expect(
      admin.action(api.receipts.printable, { bookingIds: [first.id, other.id] }),
    ).rejects.toThrow(`Booking ${other.id} has no receipt`);
  }
  await expect(
    admin.action(api.receipts.printable, {
      bookingIds: Array.from({ length: 1001 }, () => first.id),
    }),
  ).rejects.toThrow("At most 1000 receipts at a time");
});

test("one receipt that can't be opened fails the whole download, naming it and nobody in it", async () => {
  const { admin, first, paid, t } = await setup();
  using errors = vi.spyOn(console, "error").mockImplementation(() => {});
  await t.run(async (ctx) => {
    const booking = await ctx.db.get("bookings", first.id);
    if (booking?.state.kind !== "paid") {
      throw new Error("expected a paid booking");
    }
    const receipt = booking.state.receipt;
    await ctx.db.patch("bookings", first.id, {
      state: {
        ...booking.state,
        receipt: {
          ...receipt,
          seller: { ...receipt.seller, organisationNumberEncrypted: "v1.AAAA.AAAA" },
        },
      },
    });
  });

  await expect(
    admin.action(api.receipts.printable, { bookingIds: paid.map((booking) => booking.id) }),
  ).rejects.toThrow(`Receipt ${first.receiptNumber} can't be printed: its seller is unreadable`);
  expect(errors.mock.calls).toEqual([
    [
      "personal_data.unreadable",
      { what: `receipt ${first.receiptNumber} seller.organisationNumber` },
    ],
  ]);
});
