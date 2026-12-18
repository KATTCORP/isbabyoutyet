import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { DEMO_BOOKINGS, DEMO_SELLER } from "../src/demoData";
import { DEMO_ADMIN } from "../src/seedCredentials";
import type { Seller } from "../src/seller";
import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { createAuth } from "./auth";
import type { BookingState } from "./bookingValidators";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents, sessionIdentity, signUpTestUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

async function signInDemoAdmin(t: ReturnType<typeof setup>) {
  const signedIn = await t.run(async (ctx) => {
    return await createAuth(ctx).api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
    });
  });
  return t.withIdentity(await sessionIdentity(t, signedIn));
}

test("seedDemoAdmin creates an admin who signs in with the demo password", async () => {
  const t = setup();

  expect(await t.mutation(internal.seed.seedDemoAdmin, {})).toStrictEqual({
    created: true,
    email: DEMO_ADMIN.email,
  });

  const admin = await signInDemoAdmin(t);
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
});

test("seedDemoAdmin run again keeps the same account and its admin flag", async () => {
  const t = setup();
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
  const t = setup();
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
  const t = setup();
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
  const statuses = rows.map((row) => row.status);
  expect(statuses.filter((status) => status === "paid")).toHaveLength(12);
  expect(statuses.filter((status) => status === "cancelled")).toHaveLength(1);
  expect(statuses.filter((status) => status === "booked")).toHaveLength(8);
  // Paid ones have receipts from the real series, with no gaps; nothing else does.
  expect(rows.flatMap((row) => row.receipt?.number ?? []).toSorted()).toEqual(
    Array.from(
      { length: 12 },
      (_unused, index) => `SBS-2026-${String(index + 1).padStart(4, "0")}`,
    ),
  );
  expect(rows.every((row) => (row.status === "paid") === (row.receipt !== null))).toBe(true);
  // Each has its lifecycle state, and the admins heard of each.
  expect(rows.every((row) => row.adminNoticeState?.kind === "sent")).toBe(true);
  const kinds = {
    booked: "reserved",
    cancelled: "cancelled",
    paid: "paid",
  } as const satisfies Record<Doc<"bookings">["status"], BookingState["kind"]>;
  expect(rows.map((row) => row.state?.kind)).toEqual(rows.map((row) => kinds[row.status]));
  expect(new Set(rows.map((row) => row.reference)).size).toBe(rows.length);
  // Personnummer are sealed here too.
  expect(JSON.stringify(rows)).not.toContain("19881101");
  expect(rows.every((row) => row.participant.personalNumberEncrypted.startsWith("v1."))).toBe(true);
});

test("the demo seed run again adds nothing, and an admin can mark a demo booking paid straight away", async () => {
  const t = setup();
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

  const unpaid = before.find((row) => row.status === "booked");
  if (!unpaid) {
    throw new Error("expected an unpaid demo booking");
  }
  const listed = await admin.query(api.bookings.listForCourse, { courseId: unpaid.courseId });
  expect(
    listed?.every((booking) =>
      /^19(?:88|90|95)\d{8}$/.test(booking.participant.personalNumber ?? ""),
    ),
  ).toBe(true);
  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: unpaid._id,
      method: "bankgiro",
      paidOn: "2026-12-15",
    }),
  ).toStrictEqual({ alreadyPaid: false, receiptNumber: "SBS-2026-0013" });
});

test("the demo seed keeps seller details someone saved, and bookings that exist", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const admin = await signInDemoAdmin(t);
  const own: Seller = { ...DEMO_SELLER, name: "Mitt eget företag" };
  await admin.mutation(api.settings.saveSeller, { seller: own });

  expect(await t.mutation(internal.seed.seedDemoBookings, {})).toMatchObject({ seller: false });

  expect(await admin.query(api.settings.getSeller, {})).toEqual({ seller: own });
});

test("without the demo courses there is nothing to book, and the seed says so", async () => {
  const t = setup();

  expect(await t.mutation(internal.seed.seedDemoBookings, {})).toStrictEqual({
    bookings: 0,
    seller: true,
  });
});

test("no seed runs on production", async () => {
  const t = setup();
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
