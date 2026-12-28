import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { DEMO_COURSES } from "../src/demoData";
import { DEMO_ADMIN } from "../src/seedCredentials";
import { api, internal } from "./_generated/api";
import { createAuth } from "./auth";
import { insertCourse } from "./courses";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  addSigningKey,
  modules,
  registerComponents,
  sessionIdentity,
  signedInUser,
} from "./test.setup";

/** A backend on 18 December 2026 (the clock decides how far back the feed reaches). */
function setup() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-18T09:00:00.000Z"));
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ t }, () => {
    vi.useRealTimers();
  });
}

type Backend = ReturnType<typeof setup>["t"];

/** The demo courses and bookings, and one draft. */
async function seeded(t: Backend) {
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const first = DEMO_COURSES[0];
  if (!first) {
    throw new Error("no demo course");
  }
  await t.run(async (ctx) => {
    await insertCourse(ctx, {
      ...first,
      prices: [...first.prices],
      sessions: [...first.sessions],
      slug: "utkast",
      status: "draft",
      title: { en: "Draft", sv: "Utkast" },
    });
  });
}

/** The seeded demo admin, signed in with the demo password. */
async function signInDemoAdmin(t: Backend) {
  const signedIn = await t.run(async (ctx) => {
    return await createAuth(ctx).api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
    });
  });
  return t.withIdentity(await sessionIdentity(t, signedIn));
}

test("only admins read and rotate the token; the first rotate makes it", async () => {
  using backend = setup();
  const t = backend.t;
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const visitor = await signedInUser(t, { email: "someone@example.com", isAdmin: false });

  expect(await t.query(api.calendarFeed.getToken, {})).toBeNull();
  expect(await visitor.query(api.calendarFeed.getToken, {})).toBeNull();
  expect(await admin.query(api.calendarFeed.getToken, {})).toEqual({
    token: null,
    visitedAt: null,
  });
  await expect(t.mutation(api.calendarFeed.rotate, {})).rejects.toThrow("Not authenticated");
  await expect(visitor.mutation(api.calendarFeed.rotate, {})).rejects.toThrow("Not authorized");

  const token = await admin.mutation(api.calendarFeed.rotate, {});
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(await admin.query(api.calendarFeed.getToken, {})).toEqual({ token, visitedAt: null });
});

test("the feed answers every course, drafts too, with counts, and nothing for a wrong or old token", async () => {
  using backend = setup();
  const t = backend.t;
  await seeded(t);
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const token = await admin.mutation(api.calendarFeed.rotate, {});

  const courses = await t.query(api.calendarFeed.courses, { token });
  expect(courses?.map((course) => course.status).toSorted()).toEqual([
    "draft",
    "full",
    "full",
    "open",
    "open",
    "open",
  ]);
  expect(courses?.find((course) => course.status === "draft")?.title.sv).toBe("Utkast");
  // The autumn mammaträning is full on both days in the demo data.
  const full = courses?.find((course) => course.title.sv === "Mammaträning höst");
  expect(full?.sessions.map((session) => session.booked)).toEqual(
    full?.sessions.map(() => full.spotsPerSession),
  );
  // Counts only: nobody's name, email, phone number or personnummer.
  expect(JSON.stringify(courses)).not.toContain("@example.com");
  expect(JSON.stringify(courses)).not.toContain("+46");
  expect(new Set(courses?.flatMap((course) => Object.keys(course)))).toEqual(
    new Set([
      "id",
      "sessions",
      "spotsPerSession",
      "startDate",
      "status",
      "title",
      "venue",
      "weeks",
    ]),
  );
  expect(
    new Set(
      courses?.flatMap((course) => course.sessions.flatMap((session) => Object.keys(session))),
    ),
  ).toEqual(new Set(["booked", "endTime", "id", "note", "startTime", "weekday"]));

  expect(await t.query(api.calendarFeed.courses, { token: "x".repeat(43) })).toBeNull();
  expect(await t.query(api.calendarFeed.courses, { token: "short" })).toBeNull();

  const next = await admin.mutation(api.calendarFeed.rotate, {});
  expect(next).not.toBe(token);
  expect(await t.query(api.calendarFeed.courses, { token })).toBeNull();
  expect(await t.query(api.calendarFeed.courses, { token: next })).toHaveLength(
    DEMO_COURSES.length + 1,
  );
  const rows = await t.run(async (ctx) => await ctx.db.query("calendarFeeds").collect());
  expect(rows).toHaveLength(1);
});

test("each admin has their own address: the same feed, and a new one replaces only theirs", async () => {
  using backend = setup();
  const t = backend.t;
  await seeded(t);
  const sofie = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const other = await signedInUser(t, { email: "kollega@example.com", isAdmin: true });
  const sofies = await sofie.mutation(api.calendarFeed.rotate, {});
  // Viewing the card makes nothing: the other admin has no address until they make one.
  expect(await other.query(api.calendarFeed.getToken, {})).toEqual({
    token: null,
    visitedAt: null,
  });
  const others = await other.mutation(api.calendarFeed.rotate, {});
  expect(others).not.toBe(sofies);
  expect((await sofie.query(api.calendarFeed.getToken, {}))?.token).toBe(sofies);
  expect((await other.query(api.calendarFeed.getToken, {}))?.token).toBe(others);
  expect(await t.query(api.calendarFeed.courses, { token: others })).toEqual(
    await t.query(api.calendarFeed.courses, { token: sofies }),
  );

  // Sofie's fetch is hers: the other admin's to-do stays.
  await t.mutation(api.calendarFeed.markVisited, { token: sofies });
  expect((await sofie.query(api.calendarFeed.getToken, {}))?.visitedAt).not.toBeNull();
  expect((await other.query(api.calendarFeed.getToken, {}))?.visitedAt).toBeNull();
  await t.mutation(api.calendarFeed.markVisited, { token: others });
  expect((await other.query(api.calendarFeed.getToken, {}))?.visitedAt).not.toBeNull();

  // The other admin's new address leaves Sofie's working and fetched.
  const next = await other.mutation(api.calendarFeed.rotate, {});
  expect(await t.query(api.calendarFeed.courses, { token: others })).toBeNull();
  expect(await t.query(api.calendarFeed.courses, { token: next })).toHaveLength(
    DEMO_COURSES.length + 1,
  );
  expect(await t.query(api.calendarFeed.courses, { token: sofies })).toHaveLength(
    DEMO_COURSES.length + 1,
  );
  expect(await sofie.query(api.calendarFeed.getToken, {})).toMatchObject({ token: sofies });
  expect((await sofie.query(api.calendarFeed.getToken, {}))?.visitedAt).not.toBeNull();
  expect(await other.query(api.calendarFeed.getToken, {})).toEqual({
    token: next,
    visitedAt: null,
  });
  expect(await t.run(async (ctx) => await ctx.db.query("calendarFeeds").collect())).toHaveLength(2);
});

test("an admin's address stops working when they are an admin no longer, and works again if they are again", async () => {
  using backend = setup();
  const t = backend.t;
  await seeded(t);
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const former = await signedInUser(t, { email: "tidigare@example.com", isAdmin: true });
  const kept = await admin.mutation(api.calendarFeed.rotate, {});
  const token = await former.mutation(api.calendarFeed.rotate, {});

  await t.mutation(internal.admins.setAdmin, { email: "tidigare@example.com", isAdmin: false });

  expect(await t.query(api.calendarFeed.courses, { token })).toBeNull();
  await t.mutation(api.calendarFeed.markVisited, { token });
  expect(await t.run(async (ctx) => await ctx.db.query("calendarFeedVisits").collect())).toEqual(
    [],
  );
  expect(await former.query(api.calendarFeed.getToken, {})).toBeNull();
  await expect(former.mutation(api.calendarFeed.rotate, {})).rejects.toThrow("Not authorized");
  expect(await t.query(api.calendarFeed.courses, { token: kept })).toHaveLength(
    DEMO_COURSES.length + 1,
  );

  await t.mutation(internal.admins.setAdmin, { email: "tidigare@example.com", isAdmin: true });
  expect(await t.query(api.calendarFeed.courses, { token })).toHaveLength(DEMO_COURSES.length + 1);
});

test("a course over before the feed's reach is left out", async () => {
  using backend = setup();
  const t = backend.t;
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  const first = DEMO_COURSES[0];
  if (!first) {
    throw new Error("no demo course");
  }
  await t.run(async (ctx) => {
    await insertCourse(ctx, {
      ...first,
      prices: [...first.prices],
      sessions: [...first.sessions],
      slug: "lange-sedan",
      startDate: "2020-01-07",
      status: "closed",
      title: { en: "Long ago", sv: "Länge sedan" },
    });
  });
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const token = await admin.mutation(api.calendarFeed.rotate, {});

  const titles = (await t.query(api.calendarFeed.courses, { token }))?.map(
    (course) => course.title.sv,
  );
  expect(titles).not.toContain("Länge sedan");
  expect(titles).toHaveLength(DEMO_COURSES.length);
});

test("the demo admin seed makes the demo admin's token once and keeps it", async () => {
  using backend = setup();
  const t = backend.t;
  await addSigningKey(t);
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const first = await t.run(async (ctx) => await ctx.db.query("calendarFeeds").collect());
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const again = await t.run(async (ctx) => await ctx.db.query("calendarFeeds").collect());
  expect(first).toHaveLength(1);
  expect(again.map((row) => row.token)).toEqual(first.map((row) => row.token));
  const demo = await signInDemoAdmin(t);
  expect(await demo.query(api.calendarFeed.getToken, {})).toEqual({
    token: first[0]?.token,
    visitedAt: null,
  });
});

test("reserved and paid bookings count on the feed; a cancelled one gives its places back", async () => {
  using backend = setup();
  const t = backend.t;
  await seeded(t);
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const token = await admin.mutation(api.calendarFeed.rotate, {});
  const bookings = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
  const kinds = (courseId: string) =>
    new Set(bookings.filter((b) => b.courseId === courseId).map((b) => b.state.kind));
  const before = (await t.query(api.calendarFeed.courses, { token }))?.find(
    (course) => kinds(course.id).has("reserved") && kinds(course.id).has("paid"),
  );
  const holding = bookings.filter(
    (booking) => booking.courseId === before?.id && booking.state.kind !== "cancelled",
  );
  const reserved = holding.find((booking) => booking.state.kind === "reserved");
  if (!before || !reserved) {
    throw new Error("expected a demo course with reserved and paid bookings");
  }
  // Both hold places: every booking of the course but a cancelled one counts on its days.
  expect(before.sessions.map((session) => session.booked)).toEqual(
    before.sessions.map(
      (session) => holding.filter((booking) => booking.sessionIds.includes(session.id)).length,
    ),
  );

  await admin.mutation(api.bookings.cancel, { bookingId: reserved._id });

  const after = (await t.query(api.calendarFeed.courses, { token }))?.find(
    (course) => course.id === before.id,
  );
  expect(after?.sessions.map((session) => session.booked)).toEqual(
    before.sessions.map((session) =>
      reserved.sessionIds.includes(session.id) ? session.booked - 1 : session.booked,
    ),
  );
});

test("the first fetch of the current address is noted once; a new address hasn't been fetched", async () => {
  using backend = setup();
  const t = backend.t;
  // The seed makes the demo admin an address and nobody has fetched it: `/admin` asks them to add it.
  await addSigningKey(t);
  await t.mutation(internal.seed.seedDemoAdmin, {});
  const admin = await signInDemoAdmin(t);
  const made = await admin.query(api.calendarFeed.getToken, {});
  expect(made?.visitedAt).toBeNull();
  const token = made?.token ?? "";

  const before = Date.now();
  await t.mutation(api.calendarFeed.markVisited, { token });
  const first = (await admin.query(api.calendarFeed.getToken, {}))?.visitedAt;
  expect(first).toBeGreaterThanOrEqual(before);

  // Google polls the feed: later fetches write nothing.
  vi.setSystemTime(new Date("2026-12-19T09:00:00.000Z"));
  await t.mutation(api.calendarFeed.markVisited, { token });
  expect((await admin.query(api.calendarFeed.getToken, {}))?.visitedAt).toBe(first);
  expect(
    await t.run(async (ctx) => await ctx.db.query("calendarFeedVisits").collect()),
  ).toHaveLength(1);

  // A wrong token is ignored.
  await t.mutation(api.calendarFeed.markVisited, { token: "x".repeat(43) });
  await t.mutation(api.calendarFeed.markVisited, { token: "not a token" });

  // A new address starts unvisited, and the old one's visit is gone; fetching the old one notes nothing.
  const next = await admin.mutation(api.calendarFeed.rotate, {});
  expect(await admin.query(api.calendarFeed.getToken, {})).toEqual({
    token: next,
    visitedAt: null,
  });
  await t.mutation(api.calendarFeed.markVisited, { token });
  expect(await t.run(async (ctx) => await ctx.db.query("calendarFeedVisits").collect())).toEqual(
    [],
  );
  await t.mutation(api.calendarFeed.markVisited, { token: next });
  expect((await admin.query(api.calendarFeed.getToken, {}))?.visitedAt).toBeGreaterThan(first ?? 0);
});
