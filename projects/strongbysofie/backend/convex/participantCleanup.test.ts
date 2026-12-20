import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import schema from "./schema";
import { modules, registerComponents } from "./test.setup";

test("the personnummer and address are removed from every booking that has one, and nothing else changes", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  // Three bookings as the form used to store them: with both, only a
  // personnummer (sealed), and only an address.
  const stored = await t.run(async (ctx) => {
    const [both, personalNumberOnly, addressOnly] = await ctx.db.query("bookings").take(3);
    if (!both || !personalNumberOnly || !addressOnly) {
      throw new Error("expected the demo bookings");
    }
    const address: Doc<"bookings">["participant"]["address"] = {
      city: "Malmö",
      postalCode: "211 34",
      street: "Hemliga gatan 7",
    };
    const personalNumberEncrypted = "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA";
    await ctx.db.patch("bookings", both._id, {
      participant: { ...both.participant, address, personalNumberEncrypted },
    });
    await ctx.db.patch("bookings", personalNumberOnly._id, {
      participant: { ...personalNumberOnly.participant, personalNumberEncrypted },
    });
    await ctx.db.patch("bookings", addressOnly._id, {
      participant: { ...addressOnly.participant, address },
    });
    return await ctx.db.query("bookings").collect();
  });

  expect(await t.mutation(internal.participantCleanup.removeFromBookings, {})).toStrictEqual({
    cleared: 3,
  });

  const after = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
  expect(after.some((row) => "personalNumberEncrypted" in row.participant)).toBe(false);
  expect(after.some((row) => "address" in row.participant)).toBe(false);
  expect(after).toEqual(
    stored.map((row) => {
      const {
        address: _address,
        personalNumberEncrypted: _personalNumber,
        ...participant
      } = row.participant;
      return { ...row, participant };
    }),
  );
  // Run again on every deploy: a clean table changes nothing.
  expect(await t.mutation(internal.participantCleanup.removeFromBookings, {})).toStrictEqual({
    cleared: 0,
  });
  expect(await t.run(async (ctx) => await ctx.db.query("bookings").collect())).toEqual(after);
});
