import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { DEMO_BOOKINGS, DEMO_SELLER } from "../src/demoData";
import { DEMO_ADMIN } from "../src/seedCredentials";
import type { Seller } from "../src/seller";
import { api, internal } from "./_generated/api";
import { createAuth } from "./auth";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  addSigningKey,
  modules,
  registerComponents,
  sessionIdentity,
  signUpTestUser,
} from "./test.setup";

async function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  await addSigningKey(t);
  return t;
}

async function signInDemoAdmin(t: Awaited<ReturnType<typeof setup>>) {
  const signedIn = await t.run(async (ctx) => {
    return await createAuth(ctx).api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
    });
  });
  return t.withIdentity(await sessionIdentity(t, signedIn));
}

test("seedDemoAdmin creates an admin who signs in with the demo password", async () => {
  const t = await setup();

  expect(await t.mutation(internal.seed.seedDemoAdmin, {})).toStrictEqual({
    created: true,
    email: DEMO_ADMIN.email,
  });

  const admin = await signInDemoAdmin(t);
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
});

test("seedDemoAdmin run again keeps the same account and its admin flag", async () => {
  const t = await setup();
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const first = await signInDemoAdmin(t);

  expect(await t.mutation(internal.seed.seedDemoAdmin, {})).toStrictEqual({
    created: false,
    email: DEMO_ADMIN.email,
  });

  const again = await signInDemoAdmin(t);
  expect(await again.query(api.profile.get, {})).toStrictEqual(
    await first.query(api.profile.get, {}),
  );
  expect(await again.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
});

test("seedDemoAdmin makes an existing account with the demo email an admin again", async () => {
  const t = await setup();
  const signedUp = await signUpTestUser(t, {
    email: DEMO_ADMIN.email,
    headers: null,
    name: DEMO_ADMIN.name,
  });
  const account = t.withIdentity({ subject: signedUp.user.id });
  expect(await account.query(api.profile.get, {})).toMatchObject({ isAdmin: false });

  expect(await t.mutation(internal.seed.seedDemoAdmin, {})).toMatchObject({ created: false });

  expect(await account.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
});

test("the demo seed leaves a backend ready to click through: courses, seller, bookings in every state", async () => {
  const t = await setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});

  expect(await t.mutation(internal.seed.seedDemoBookings, {})).toStrictEqual({
    bookings: DEMO_BOOKINGS.length,
    seller: true,
  });

  const courses = await t.query(api.courses.listPublic, {});
  const spots = Object.fromEntries(
    courses.map((course) => [
      course.slug,
      course.sessions.map((session) => [session.id, session.spotsLeft]),
    ]),
  );
  expect(spots).toEqual({
    // A single class: one week, one session.
    "mellandagspass-2026": [["tue", 10]],
    // Full on both days.
    "mammatraning-host-2026": [
      ["tue", 0],
      ["thu", 0],
    ],
    // One place left on Tuesdays.
    "mammatraning-var-2027": [
      ["tue", 1],
      ["thu", 5],
    ],
    "tjejtraning-var-2027": [["sun", 11]],
    // Marked full by hand, before anyone booked.
    "tjejpasset-kvall-2027": [["wed", 12]],
  });
  expect(courses.find((course) => course.slug === "mellandagspass-2026")).toMatchObject({
    sessions: [{ id: "tue" }],
    status: "open",
    weeks: 1,
  });
  expect(courses.filter((course) => course.status === "open").map((course) => course.kind)).toEqual(
    expect.arrayContaining(["mammatraning", "tjejtraning"]),
  );

  const rows = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
  const kinds = rows.map((row) => row.state.kind);
  expect(kinds.filter((kind) => kind === "paid")).toHaveLength(11);
  expect(kinds.filter((kind) => kind === "free")).toHaveLength(1);
  expect(kinds.filter((kind) => kind === "cancelled")).toHaveLength(1);
  expect(kinds.filter((kind) => kind === "reserved")).toHaveLength(8);
  // The admins heard of every demo booking.
  expect(rows.every((row) => row.adminNoticeState.kind === "sent")).toBe(true);
  // Paid ones have receipts from the real series, carrying on from the demo seller's own
  // numbers with no gaps; nothing else does, not the one let in free either.
  expect(
    rows.flatMap((row) => (row.state.kind === "paid" ? [row.state.receipt.number] : [])).toSorted(),
  ).toEqual(
    Array.from({ length: 11 }, (_unused, index) => `2026-${String(index + 62).padStart(3, "0")}`),
  );
  const free = rows.find((row) => row.state.kind === "free");
  expect(free?.participant.name).toBe("Lova Testberg");
  expect(free?.state).toMatchObject({ byName: "Demo Admin", kind: "free" });
  expect(new Set(rows.map((row) => row.reference)).size).toBe(rows.length);
  // Some gave a phone number, some didn't; each is one PTS reserves for fiction.
  const phones = rows.flatMap((row) => row.participant.phone ?? []);
  expect(phones.length).toBeGreaterThan(0);
  expect(phones.length).toBeLessThan(rows.length);
  expect(phones.filter((phone) => !/^\+467017406(?:0[5-9]|[1-9]\d)$/.test(phone))).toEqual([]);
});

test("the demo seed run again adds nothing, and an admin can mark a demo booking paid straight away", async () => {
  const t = await setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const admin = await signInDemoAdmin(t);
  const before = await t.run(async (ctx) => await ctx.db.query("bookings").collect());

  expect(await t.mutation(internal.seed.seedPlaceholderCourses, {})).toStrictEqual({ inserted: 0 });
  expect(await t.mutation(internal.seed.seedDemoBookings, {})).toStrictEqual({
    bookings: 0,
    seller: false,
  });

  expect(await t.run(async (ctx) => await ctx.db.query("bookings").collect())).toEqual(before);
  expect(await t.run(async (ctx) => await ctx.db.query("settings").collect())).toHaveLength(1);
  expect(await admin.query(api.settings.getSeller, {})).toEqual({ seller: DEMO_SELLER });

  const unpaid = before.find((row) => row.state.kind === "reserved");
  if (!unpaid) {
    throw new Error("expected an unpaid demo booking");
  }
  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: unpaid._id,
      method: "bankgiro",
      paidOn: "2026-12-15",
      receiptSequence: null,
    }),
  ).toStrictEqual({ alreadyPaid: false, receiptNumber: "2026-073" });
});

test("the demo seed keeps seller details someone saved, and bookings that exist", async () => {
  const t = await setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const admin = await signInDemoAdmin(t);
  const own: Seller = { ...DEMO_SELLER, name: "Mitt eget företag" };
  await admin.mutation(api.settings.saveSeller, { seller: own });

  expect(await t.mutation(internal.seed.seedDemoBookings, {})).toMatchObject({ seller: false });

  expect(await admin.query(api.settings.getSeller, {})).toEqual({ seller: own });
});

test("without the demo courses there is nothing to book, and the seed says so", async () => {
  const t = await setup();

  expect(await t.mutation(internal.seed.seedDemoBookings, {})).toStrictEqual({
    bookings: 0,
    seller: true,
  });
});

test("no seed runs on production", async () => {
  const t = await setup();
  vi.stubEnv("VERCEL_ENV", "production");
  await using _restore = makeResource({}, () => {
    vi.unstubAllEnvs();
  });

  for (const seed of [
    internal.seed.seedPlaceholderCourses,
    internal.seed.seedDemoBookings,
    internal.seed.seedDemoAdmin,
  ]) {
    await expect(t.mutation(seed, {})).rejects.toThrow("Production is never seeded");
  }
  expect(await t.query(api.courses.listPublic, {})).toEqual([]);
});
