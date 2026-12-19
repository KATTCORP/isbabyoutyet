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
  modules,
  registerComponents,
  sessionIdentity,
  signUpTestUser,
  TEST_DEMO_PASSWORD,
  TEST_PASSWORD,
} from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

async function signInDemoAdmin(t: ReturnType<typeof setup>) {
  const signedIn = await t.run(async (ctx) => {
    return await createAuth(ctx).api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: TEST_DEMO_PASSWORD },
    });
  });
  return t.withIdentity(await sessionIdentity(t, signedIn));
}

/** The demo admin's credential account password hash, as Better Auth stores it. */
async function demoAdminPasswordHash(t: ReturnType<typeof setup>) {
  return await t.run(async (ctx) => {
    const auth = await createAuth(ctx).$context;
    const user = await auth.internalAdapter.findUserByEmail(DEMO_ADMIN.email);
    if (!user) {
      throw new Error("expected the demo admin");
    }
    const account = await auth.internalAdapter.findCredentialAccount(user.user.id);
    return account?.password ?? null;
  });
}

test("seedDemoAdmin creates an admin who signs in with the demo password", async () => {
  const t = setup();

  expect(
    await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD }),
  ).toStrictEqual({
    created: true,
    email: DEMO_ADMIN.email,
  });

  const admin = await signInDemoAdmin(t);
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
});

test("seedDemoAdmin run again keeps the same account and its admin flag", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD });
  const first = await signInDemoAdmin(t);

  expect(
    await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD }),
  ).toStrictEqual({
    created: false,
    email: DEMO_ADMIN.email,
  });

  const again = await signInDemoAdmin(t);
  expect(await again.query(api.profile.get, {})).toStrictEqual(
    await first.query(api.profile.get, {}),
  );
  expect(await again.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
});

test("seedDemoAdmin run again leaves a matching password hash as it is", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD });
  const hash = await demoAdminPasswordHash(t);

  await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD });

  expect(await demoAdminPasswordHash(t)).toBe(hash);
});

test("seedDemoAdmin with a new password, as every preview deploy has, replaces the old one", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedDemoAdmin, { password: "last-deploys-password" });

  expect(
    await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD }),
  ).toMatchObject({ created: false });

  const admin = await signInDemoAdmin(t);
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  const oldPassword = await t.run(async (ctx) => {
    const signIn = await createAuth(ctx).api.signInEmail({
      asResponse: true,
      body: { email: DEMO_ADMIN.email, password: "last-deploys-password" },
    });
    return signIn.status;
  });
  expect(oldPassword).toBe(401);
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

  expect(
    await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD }),
  ).toMatchObject({ created: false });

  expect(await account.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
});

test("seedDemoAdmin gives an existing demo admin with another password the one it is given", async () => {
  // Like a preview's kept account, seeded by the deploy before with its own password.
  const t = setup();
  await signUpTestUser(t, { email: DEMO_ADMIN.email, headers: null, name: DEMO_ADMIN.name });

  await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD });

  const admin = await signInDemoAdmin(t);
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  const oldPassword = await t.run(async (ctx) => {
    const signIn = await createAuth(ctx).api.signInEmail({
      asResponse: true,
      body: { email: DEMO_ADMIN.email, password: TEST_PASSWORD },
    });
    return signIn.status;
  });
  expect(oldPassword).toBe(401);
});

test("seedDemoAdmin links a credential account to a demo admin that has none", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: DEMO_ADMIN.email,
    headers: null,
    name: DEMO_ADMIN.name,
  });
  await t.run(async (ctx) => {
    const auth = await createAuth(ctx).$context;
    await auth.internalAdapter.deleteAccounts(signedUp.user.id);
  });
  expect(await demoAdminPasswordHash(t)).toBeNull();

  expect(
    await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD }),
  ).toMatchObject({ created: false });

  const admin = await signInDemoAdmin(t);
  expect(await admin.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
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
  const kinds = rows.map((row) => row.state.kind);
  expect(kinds.filter((kind) => kind === "paid")).toHaveLength(12);
  expect(kinds.filter((kind) => kind === "cancelled")).toHaveLength(1);
  expect(kinds.filter((kind) => kind === "reserved")).toHaveLength(8);
  // The admins heard of every demo booking.
  expect(rows.every((row) => row.adminNoticeState.kind === "sent")).toBe(true);
  // Paid ones have receipts from the real series, with no gaps; nothing else does.
  expect(
    rows.flatMap((row) => (row.state.kind === "paid" ? [row.state.receipt.number] : [])).toSorted(),
  ).toEqual(
    Array.from(
      { length: 12 },
      (_unused, index) => `SBS-2026-${String(index + 1).padStart(4, "0")}`,
    ),
  );
  expect(new Set(rows.map((row) => row.reference)).size).toBe(rows.length);
  // Personnummer are sealed here too.
  expect(JSON.stringify(rows)).not.toContain("19881101");
  expect(rows.every((row) => row.participant.personalNumberEncrypted.startsWith("v1."))).toBe(true);
});

test("the demo seed run again adds nothing, and an admin can mark a demo booking paid straight away", async () => {
  const t = setup();
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD });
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
  await t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD });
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

  for (const seed of [internal.seed.seedPlaceholderCourses, internal.seed.seedDemoBookings]) {
    await expect(t.mutation(seed, {})).rejects.toThrow("Production is never seeded");
  }
  await expect(
    t.mutation(internal.seed.seedDemoAdmin, { password: TEST_DEMO_PASSWORD }),
  ).rejects.toThrow("Production is never seeded");
  expect(await t.query(api.courses.listPublic, {})).toEqual([]);
});
