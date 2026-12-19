import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { internal } from "./_generated/api";
import schema from "./schema";
import { modules, registerComponents } from "./test.setup";

test("the personnummer is removed from every booking that has one, and nothing else changes", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  // Two bookings as the form used to store them, with the personnummer sealed.
  const stored = await t.run(async (ctx) => {
    const [first, second] = await ctx.db.query("bookings").take(2);
    if (!first || !second) {
      throw new Error("expected the demo bookings");
    }
    for (const booking of [first, second]) {
      await ctx.db.patch("bookings", booking._id, {
        participant: {
          ...booking.participant,
          personalNumberEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
        },
      });
    }
    return await ctx.db.query("bookings").collect();
  });

  expect(await t.mutation(internal.personalNumberCleanup.removeFromBookings, {})).toStrictEqual({
    cleared: 2,
  });

  const after = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
  expect(after.some((row) => "personalNumberEncrypted" in row.participant)).toBe(false);
  expect(after).toEqual(
    stored.map((row) => {
      const { personalNumberEncrypted: _removed, ...participant } = row.participant;
      return { ...row, participant };
    }),
  );
  // Run again on every deploy: a clean table changes nothing.
  expect(await t.mutation(internal.personalNumberCleanup.removeFromBookings, {})).toStrictEqual({
    cleared: 0,
  });
  expect(await t.run(async (ctx) => await ctx.db.query("bookings").collect())).toEqual(after);
});
