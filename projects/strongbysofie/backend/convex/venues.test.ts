import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import type { FunctionArgs, WithoutSystemFields } from "convex/server";
import { expect, test } from "vitest";
import { MALMO_MUAY_THAI } from "../src/courses";
import type { CourseVenue } from "../src/courses";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import schema from "./schema";
import { modules, registerComponents, signedInUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

type TestConvex = ReturnType<typeof setup>;
type NewCourse = FunctionArgs<typeof api.courses.create>["course"];

const PARK: CourseVenue = { address: "Pildammsvägen 1", city: "Malmö", name: "Pildammsparken" };

/** An open tjejträning on Wednesdays this autumn, at the default venue unless it names one. */
function course(overrides: Partial<NewCourse>): NewCourse {
  return {
    kind: "tjejtraning",
    prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "19:00", id: "wed", note: null, startTime: "18:00", weekday: 3 }],
    slug: null,
    spotsPerSession: null,
    startDate: "2030-09-04",
    status: "open",
    summary: { en: "Pads and kicks.", sv: "Mittsar och sparkar." },
    title: { en: "Women's muay thai", sv: "Tjejträning" },
    venueId: null,
    weeks: 8,
    ...overrides,
  };
}

async function admin(t: TestConvex) {
  return await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
}

/** The `ConvexError` data a refused call throws. */
async function errorOf(call: Promise<unknown>) {
  const rejected = await call.then(
    () => null,
    (error: Error) => error,
  );
  if (!(rejected instanceof ConvexError)) {
    throw new Error(`expected a ConvexError, got ${String(rejected)}`);
  }
  return rejected.data;
}

test("the first venue is the default, and a new course without one gets it", async () => {
  const t = setup();
  const sofie = await admin(t);
  const gym = await sofie.mutation(api.venues.create, { venue: MALMO_MUAY_THAI });
  await sofie.mutation(api.venues.create, { venue: PARK });

  const id = await sofie.mutation(api.courses.create, { course: course({}) });

  expect(await sofie.query(api.courses.get, { id })).toMatchObject({
    venue: MALMO_MUAY_THAI,
    venueId: gym,
  });
  expect(await t.query(api.venues.getDefault, {})).toEqual(MALMO_MUAY_THAI);
  expect(await sofie.query(api.venues.list, {})).toMatchObject([
    { _id: gym, courses: 1, isDefault: true },
    { courses: 0, isDefault: false, name: "Pildammsparken" },
  ]);
});

test("a new course gets whichever venue is the default now", async () => {
  const t = setup();
  const sofie = await admin(t);
  await sofie.mutation(api.venues.create, { venue: MALMO_MUAY_THAI });
  const park = await sofie.mutation(api.venues.create, { venue: PARK });

  await sofie.mutation(api.venues.setDefault, { id: park });
  const id = await sofie.mutation(api.courses.create, { course: course({}) });

  expect(await sofie.query(api.courses.get, { id })).toMatchObject({ venue: PARK, venueId: park });
  expect(await t.query(api.venues.getDefault, {})).toEqual(PARK);
  const venues = await sofie.query(api.venues.list, {});
  expect(venues?.filter((venue) => venue.isDefault).map((venue) => venue._id)).toEqual([park]);
});

test("editing a venue moves every course at it: the site, admin, and a booking's page", async () => {
  const t = setup();
  const sofie = await admin(t);
  const gym = await sofie.mutation(api.venues.create, { venue: MALMO_MUAY_THAI });
  const first = await sofie.mutation(api.courses.create, { course: course({}) });
  const second = await sofie.mutation(api.courses.create, {
    course: course({ title: { en: "Postnatal", sv: "Mammaträning" }, venueId: gym }),
  });
  const booking = await t.mutation(api.bookings.start, {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId: first,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "211 22", street: "Storgatan 1" },
      email: "anna@example.com",
      firstName: "Anna",
      lastName: "Andersson",
      personalNumber: "19900101-0017",
    },
    sessionIds: ["wed"],
  });
  const moved: CourseVenue = { address: "Bergsgatan 20", city: "Malmö", name: "Malmö Muay Thai" };

  await sofie.mutation(api.venues.update, { id: gym, venue: moved });

  const listed = await t.query(api.courses.listPublic, {});
  expect(listed.map((public_) => [public_.id, public_.venue])).toEqual([
    [first, moved],
    [second, moved],
  ]);
  expect(await sofie.query(api.courses.get, { id: second })).toMatchObject({ venue: moved });
  expect(await t.query(api.bookings.byToken, { token: booking.accessToken })).toMatchObject({
    course: { venue: moved },
  });
});

test("a venue's name, address and city must be filled in", async () => {
  const t = setup();
  const sofie = await admin(t);

  expect(
    await errorOf(
      sofie.mutation(api.venues.create, { venue: { address: " ", city: "", name: "Gym" } }),
    ),
  ).toEqual({ code: "VENUE_REJECTED", problems: ["ADDRESS_MISSING", "CITY_MISSING"] });
  const id = await sofie.mutation(api.venues.create, {
    venue: { address: " Barkgatan 9 ", city: "Malmö", name: "Malmö Muay Thai " },
  });
  expect(
    await errorOf(
      sofie.mutation(api.venues.update, { id, venue: { ...MALMO_MUAY_THAI, name: "" } }),
    ),
  ).toEqual({ code: "VENUE_REJECTED", problems: ["NAME_MISSING"] });
  // Stored trimmed.
  expect(await t.query(api.venues.getDefault, {})).toEqual(MALMO_MUAY_THAI);
});

test("a venue a course is at can't be deleted, nor can the default; an unused one can", async () => {
  const t = setup();
  const sofie = await admin(t);
  const gym = await sofie.mutation(api.venues.create, { venue: MALMO_MUAY_THAI });
  const park = await sofie.mutation(api.venues.create, { venue: PARK });
  const id = await sofie.mutation(api.courses.create, { course: course({ venueId: park }) });

  expect(await errorOf(sofie.mutation(api.venues.remove, { id: park }))).toEqual({
    code: "VENUE_IN_USE",
    courses: 1,
  });
  expect(await errorOf(sofie.mutation(api.venues.remove, { id: gym }))).toEqual({
    code: "VENUE_IS_DEFAULT",
  });

  await sofie.mutation(api.courses.update, { id, patch: { venueId: null } });
  await sofie.mutation(api.venues.remove, { id: park });

  expect(await sofie.query(api.venues.list, {})).toMatchObject([{ _id: gym }]);
  expect(await errorOf(sofie.mutation(api.venues.remove, { id: park }))).toEqual({
    code: "VENUE_NOT_FOUND",
  });
});

test("a course at a venue that doesn't exist, or with no venue at all, is refused", async () => {
  const t = setup();
  const sofie = await admin(t);

  expect(await errorOf(sofie.mutation(api.courses.create, { course: course({}) }))).toEqual({
    code: "COURSE_REJECTED",
    problems: ["VENUE_MISSING"],
  });
  await sofie.mutation(api.venues.create, { venue: MALMO_MUAY_THAI });
  const gone: Id<"venues"> = await sofie.mutation(api.venues.create, { venue: PARK });
  await sofie.mutation(api.venues.remove, { id: gone });
  expect(
    await errorOf(sofie.mutation(api.courses.create, { course: course({ venueId: gone }) })),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["VENUE_MISSING"] });
});

test("only admins see or change venues", async () => {
  const t = setup();
  const visitor = await signedInUser(t, { email: "anna@example.com", isAdmin: false });

  expect(await visitor.query(api.venues.list, {})).toBeNull();
  await expect(visitor.mutation(api.venues.create, { venue: PARK })).rejects.toThrow(
    "Not authorized",
  );
  await expect(t.mutation(api.venues.create, { venue: PARK })).rejects.toThrow("Not authenticated");
});

test("the migration points courses saved with their own venue at a shared row, once", async () => {
  const t = setup();
  const sofie = await admin(t);
  const { slug: _made, venueId: _shared, ...fields } = course({ status: "draft" });
  const legacy: WithoutSystemFields<Doc<"courses">> = {
    ...fields,
    deletedAt: null,
    slug: "tjejtraning-2030",
    updatedAt: 1,
  };
  const [first, second, elsewhere] = await t.run(async (ctx) => [
    await ctx.db.insert("courses", { ...legacy, venue: MALMO_MUAY_THAI }),
    await ctx.db.insert("courses", { ...legacy, venue: MALMO_MUAY_THAI }),
    await ctx.db.insert("courses", { ...legacy, venue: PARK }),
  ]);

  // Before it runs, a course still shows its own copy.
  expect(await sofie.query(api.courses.get, { id: elsewhere })).toMatchObject({ venue: PARK });

  expect(await t.mutation(internal.migrations.linkCourseVenues, {})).toEqual({
    createdDefault: true,
    linked: 3,
  });
  expect(await t.mutation(internal.migrations.linkCourseVenues, {})).toEqual({
    createdDefault: false,
    linked: 0,
  });

  const venues = await sofie.query(api.venues.list, {});
  expect(venues).toMatchObject([
    { ...MALMO_MUAY_THAI, courses: 2, isDefault: true },
    { ...PARK, courses: 1, isDefault: false },
  ]);
  const rows = await t.run(
    async (ctx) => await Promise.all([first, second].map((id) => ctx.db.get("courses", id))),
  );
  expect(rows.map((row) => [row?.venue, row?.venueId])).toEqual([
    [undefined, venues?.[0]?._id],
    [undefined, venues?.[0]?._id],
  ]);
});

test("the migration gives a deployment without courses its default venue, Malmö Muay Thai", async () => {
  const t = setup();

  expect(await t.mutation(internal.migrations.linkCourseVenues, {})).toEqual({
    createdDefault: true,
    linked: 0,
  });
  expect(await t.query(api.venues.getDefault, {})).toEqual(MALMO_MUAY_THAI);
});
