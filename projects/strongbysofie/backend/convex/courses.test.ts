import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { expect, test } from "vitest";
import { MALMO_MUAY_THAI } from "../src/courses";
import type { CourseVenue, PublicCourse } from "../src/courses";
import { DEMO_COURSES, DEMO_SELLER } from "../src/demoData";
import type { FunctionArgs } from "convex/server";
import { api, internal } from "./_generated/api";
import type { CourseRejection } from "./courses";
import schema from "./schema";
import { modules, registerComponents, signedInUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

/** A course to create under an address of its own (`slug: null` lets the backend make one). */
type CourseArgs = FunctionArgs<typeof api.courses.create>["course"] & { slug: string };

function fields(overrides: Partial<CourseArgs>): CourseArgs {
  return {
    kind: "tjejtraning",
    prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "19:00", id: "wed", note: null, startTime: "18:00", weekday: 3 }],
    slug: "tjejtraning-host-2027",
    spotsPerSession: null,
    startDate: "2027-09-01",
    status: "open",
    summary: { en: "Pads and kicks.", sv: "Mittsar och sparkar." },
    title: { en: "Women's muay thai", sv: "Tjejträning" },
    venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
    weeks: 8,
    ...overrides,
  };
}

/** `course` as the public site gets it when nobody has booked: every place still free. */
function unbooked(course: CourseArgs): Omit<PublicCourse, "id" | "status"> {
  return {
    ...course,
    // No seller details saved: nothing said about VAT.
    priceVat: null,
    sessions: course.sessions.map((session) => ({
      ...session,
      spotsLeft: course.spotsPerSession,
    })),
  };
}

/** The `ConvexError` data a rejected call throws. */
async function rejectionOf(call: Promise<unknown>) {
  const rejected = await call.then(
    () => null,
    (error: Error) => error,
  );
  if (!(rejected instanceof ConvexError)) {
    throw new Error(`expected a ConvexError, got ${String(rejected)}`);
  }
  // SAFETY: courses.ts throws only `CourseRejection` data from these calls.
  return rejected.data as CourseRejection;
}

test("the public list shows open, full and closed courses by start date, never drafts or deleted ones", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const later = await admin.mutation(api.courses.create, {
    course: fields({ slug: "later", startDate: "2027-10-01", status: "full" }),
  });
  await admin.mutation(api.courses.create, {
    course: fields({ slug: "earlier", startDate: "2027-02-01", status: "closed" }),
  });
  await admin.mutation(api.courses.create, { course: fields({ slug: "draft", status: "draft" }) });
  const removed = await admin.mutation(api.courses.create, { course: fields({ slug: "gone" }) });
  await admin.mutation(api.courses.remove, { id: removed });

  const listed = await t.query(api.courses.listPublic, {});

  expect(listed.map((course) => [course.slug, course.status])).toEqual([
    ["earlier", "closed"],
    ["later", "full"],
  ]);
  expect(listed[1]).toEqual({
    ...unbooked(fields({ slug: "later", startDate: "2027-10-01" })),
    id: later,
    status: "full",
  });
});

test("public courses say whether their prices include VAT, as the seller details do", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const id = await admin.mutation(api.courses.create, { course: fields({}) });
  type Seen = {
    byRef: PublicCourse["priceVat"] | undefined;
    listed: Array<PublicCourse["priceVat"]>;
  };
  const priceVat = async (): Promise<Seen> => ({
    byRef: (await t.query(api.courses.getPublicByRef, { ref: id }))?.priceVat,
    listed: (await t.query(api.courses.listPublic, {})).map((course) => course.priceVat),
  });
  expect(await priceVat()).toEqual({ byRef: null, listed: [null] });

  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, vat: { registered: false } },
  });
  expect(await priceVat()).toEqual({
    byRef: { registered: false },
    listed: [{ registered: false }],
  });

  const registered: PublicCourse["priceVat"] = { ratePercent: 6, registered: true };
  await admin.mutation(api.settings.saveSeller, { seller: { ...DEMO_SELLER, vat: registered } });
  expect(await priceVat()).toEqual({ byRef: registered, listed: [registered] });
});

test("anyone reads one public course by slug or id, but never a draft or a deleted one", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const removed = await admin.mutation(api.courses.create, { course: fields({ slug: "reused" }) });
  await admin.mutation(api.courses.remove, { id: removed });
  const live = await admin.mutation(api.courses.create, {
    course: fields({ slug: "reused", status: "closed" }),
  });
  await admin.mutation(api.courses.create, { course: fields({ slug: "draft", status: "draft" }) });

  const expected: PublicCourse = {
    ...unbooked(fields({ slug: "reused" })),
    id: live,
    status: "closed",
  };
  expect(await t.query(api.courses.getPublicByRef, { ref: "reused" })).toEqual(expected);
  expect(await t.query(api.courses.getPublicByRef, { ref: live })).toEqual(expected);
  expect(await t.query(api.courses.getPublicByRef, { ref: "draft" })).toBeNull();
  expect(await t.query(api.courses.getPublicByRef, { ref: removed })).toBeNull();
  expect(await t.query(api.courses.getPublicByRef, { ref: "missing" })).toBeNull();
});

test("admins list every live course, drafts included", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  await admin.mutation(api.courses.create, { course: fields({ slug: "draft", status: "draft" }) });

  const listed = await admin.query(api.courses.listAll, {});

  expect(listed?.map((course) => course.status)).toEqual(["draft"]);
});

test("anonymous callers and non-admins get nothing from admin reads", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const id = await admin.mutation(api.courses.create, { course: fields({}) });
  const participant = await signedInUser(t, { email: "deltagare@example.com", isAdmin: false });

  expect(await admin.query(api.courses.get, { id: "not-an-id" })).toBeNull();
  for (const caller of [t, participant]) {
    expect(await caller.query(api.courses.listAll, {})).toBeNull();
    expect(await caller.query(api.courses.get, { id })).toBeNull();
  }
});

const LUND: CourseVenue = { address: "Gatan 1", city: "Lund", name: "Annan klubb" };

test("a new course starts at Malmö Muay Thai before there is any course", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });

  expect(await admin.query(api.courses.newCourseVenue, {})).toEqual(MALMO_MUAY_THAI);
});

test("a new course starts at the venue of the course that starts last, deleted ones skipped", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const later = await admin.mutation(api.courses.create, {
    course: fields({ slug: "lund", startDate: "2027-12-01", venue: LUND }),
  });
  const elsewhere: CourseVenue = { address: "Vägen 2", city: "Malmö", name: "Ny lokal" };
  // Added last, though it starts first: the start dates decide.
  await admin.mutation(api.courses.create, {
    course: fields({ slug: "elsewhere", startDate: "2027-02-01", venue: elsewhere }),
  });
  expect(await admin.query(api.courses.newCourseVenue, {})).toEqual(LUND);

  await admin.mutation(api.courses.remove, { id: later });
  expect(await admin.query(api.courses.newCourseVenue, {})).toEqual(elsewhere);
});

test("a new course skips closed courses' venues, recorded past rounds included", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const oldGym: CourseVenue = { address: "Förr 3", city: "Malmö", name: "Gamla lokalen" };
  await admin.mutation(api.courses.create, {
    course: fields({ slug: "now", startDate: "2027-02-01", venue: LUND }),
  });
  // An agent records Sofie's past rounds after the current one, the last of
  // them closed but dated after it.
  for (const startDate of ["2025-09-02", "2027-03-01"]) {
    await admin.mutation(api.courses.create, {
      course: fields({ slug: `past-${startDate}`, startDate, status: "closed", venue: oldGym }),
    });
  }
  expect(await admin.query(api.courses.newCourseVenue, {})).toEqual(LUND);
});

test("with only closed courses, a new course starts at the venue of the one that starts last", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const oldGym: CourseVenue = { address: "Förr 3", city: "Malmö", name: "Gamla lokalen" };
  for (const [startDate, venue] of [
    ["2025-09-02", LUND],
    ["2024-09-02", oldGym],
  ] as const) {
    await admin.mutation(api.courses.create, {
      course: fields({ slug: `past-${startDate}`, startDate, status: "closed", venue }),
    });
  }
  expect(await admin.query(api.courses.newCourseVenue, {})).toEqual(LUND);
});

test("anonymous callers and non-admins get no venue for a new course", async () => {
  const t = setup();
  const participant = await signedInUser(t, { email: "deltagare@example.com", isAdmin: false });

  for (const caller of [t, participant]) {
    expect(await caller.query(api.courses.newCourseVenue, {})).toBeNull();
  }
});

test("anonymous callers and non-admins can't change courses", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const id = await admin.mutation(api.courses.create, { course: fields({}) });
  const participant = await signedInUser(t, { email: "deltagare@example.com", isAdmin: false });

  await expect(t.mutation(api.courses.create, { course: fields({ slug: "x" }) })).rejects.toThrow(
    "Not authenticated",
  );
  await expect(
    participant.mutation(api.courses.create, { course: fields({ slug: "x" }) }),
  ).rejects.toThrow("Not authorized");
  await expect(
    participant.mutation(api.courses.update, { id, patch: { weeks: 2 } }),
  ).rejects.toThrow("Not authorized");
  await expect(participant.mutation(api.courses.remove, { id })).rejects.toThrow("Not authorized");
  expect(await admin.query(api.courses.get, { id })).toMatchObject({ weeks: 8 });
});

test("an admin updates only the fields in the patch", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const id = await admin.mutation(api.courses.create, { course: fields({}) });

  await admin.mutation(api.courses.update, {
    id,
    patch: { status: "full", title: { en: "Full", sv: "Fullt" } },
  });

  // The new title moves the address (`courseSlugs.test.ts`).
  expect(await admin.query(api.courses.get, { id })).toMatchObject({
    ...fields({ slug: "fullt-2027", status: "full", title: { en: "Full", sv: "Fullt" } }),
    deletedAt: null,
  });
});

test("a removed course is gone for admins too, and can't be changed", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const id = await admin.mutation(api.courses.create, { course: fields({}) });

  await admin.mutation(api.courses.remove, { id });

  expect(await admin.query(api.courses.get, { id })).toBeNull();
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
  expect(await rejectionOf(admin.mutation(api.courses.remove, { id }))).toEqual({
    code: "COURSE_NOT_FOUND",
  });
  // The row is kept, marked deleted.
  expect(await t.run(async (ctx) => await ctx.db.get("courses", id))).toMatchObject({
    deletedAt: expect.any(Number),
  });
});

test("a new course without an address gets one from its title and start year, numbered when taken", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const course: FunctionArgs<typeof api.courses.create>["course"] = {
    ...fields({
      startDate: "2027-01-19",
      title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    }),
    slug: null,
  };

  const first = await admin.mutation(api.courses.create, { course });
  await admin.mutation(api.courses.create, { course });
  const third = await admin.mutation(api.courses.create, { course });
  const slugs = async () =>
    (await admin.query(api.courses.listAll, {}))?.map((listed) => listed.slug).toSorted();
  expect(await slugs()).toEqual([
    "mammatraning-var-2027",
    "mammatraning-var-2027-2",
    "mammatraning-var-2027-3",
  ]);

  // A new title moves the address, and the old one still leads to the
  // course; a deleted course frees its own.
  await admin.mutation(api.courses.update, {
    id: third,
    patch: { title: { en: "Renamed", sv: "Omdöpt" } },
  });
  await admin.mutation(api.courses.remove, { id: first });
  await admin.mutation(api.courses.create, { course });
  expect(await slugs()).toEqual([
    "mammatraning-var-2027",
    "mammatraning-var-2027-2",
    "omdopt-2027",
  ]);
  expect(
    await t.query(api.courses.getPublicByRef, { ref: "mammatraning-var-2027-3" }),
  ).toMatchObject({ id: third, slug: "omdopt-2027" });
});

test("slugs are unique among live courses", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const first = await admin.mutation(api.courses.create, { course: fields({ slug: "taken" }) });
  const second = await admin.mutation(api.courses.create, { course: fields({ slug: "free" }) });

  expect(
    await rejectionOf(admin.mutation(api.courses.create, { course: fields({ slug: "taken" }) })),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["SLUG_TAKEN"] });
  expect(
    await rejectionOf(admin.mutation(api.courses.update, { id: second, patch: { slug: "taken" } })),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["SLUG_TAKEN"] });

  // Saving a course under its own slug is fine, and a deleted course frees its slug.
  await admin.mutation(api.courses.update, { id: first, patch: { slug: "taken", weeks: 7 } });
  await admin.mutation(api.courses.remove, { id: first });
  await admin.mutation(api.courses.update, { id: second, patch: { slug: "taken" } });
});

test("courses need sessions with HH:MM times and at least one price", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });

  expect(
    await rejectionOf(
      admin.mutation(api.courses.create, {
        course: fields({ prices: [], sessions: [], slug: "Not A Slug", startDate: "2027-02-30" }),
      }),
    ),
  ).toEqual({
    code: "COURSE_REJECTED",
    problems: ["SLUG_INVALID", "START_DATE_INVALID", "SESSIONS_EMPTY", "PRICES_EMPTY"],
  });
  expect(
    await rejectionOf(
      admin.mutation(api.courses.create, {
        course: fields({
          sessions: [{ endTime: "7pm", id: "wed", note: null, startTime: "18:00", weekday: 3 }],
        }),
      }),
    ),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["SESSION_TIME_INVALID"] });
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
});

test("a course's places per session day are a positive whole number, or no limit", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });

  for (const spotsPerSession of [0, -1, 2.5]) {
    expect(
      await rejectionOf(
        admin.mutation(api.courses.create, { course: fields({ spotsPerSession }) }),
      ),
    ).toEqual({ code: "COURSE_REJECTED", problems: ["SPOTS_INVALID"] });
  }
  const id = await admin.mutation(api.courses.create, { course: fields({ spotsPerSession: 12 }) });
  expect(await t.query(api.courses.listPublic, {})).toMatchObject([
    { sessions: [{ id: "wed", spotsLeft: 12 }], spotsPerSession: 12 },
  ]);

  // A patch without the key keeps the limit; `null` removes it.
  await admin.mutation(api.courses.update, { id, patch: { weeks: 9 } });
  expect(await admin.query(api.courses.get, { id })).toMatchObject({ spotsPerSession: 12 });
  expect(
    await rejectionOf(admin.mutation(api.courses.update, { id, patch: { spotsPerSession: 0 } })),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["SPOTS_INVALID"] });
  await admin.mutation(api.courses.update, { id, patch: { spotsPerSession: null } });
  expect(await t.query(api.courses.listPublic, {})).toMatchObject([
    { sessions: [{ id: "wed", spotsLeft: null }], spotsPerSession: null },
  ]);
});

test("a course saved before courses had a limit reads as having none", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const { spotsPerSession: _never, ...before } = fields({});
  const id = await t.run(
    async (ctx) => await ctx.db.insert("courses", { ...before, deletedAt: null, updatedAt: 1 }),
  );

  expect(await t.query(api.courses.listPublic, {})).toEqual([
    { ...unbooked(fields({})), id, status: "open" },
  ]);
  expect(await admin.query(api.courses.get, { id })).toMatchObject({ spotsPerSession: null });
  expect(await admin.query(api.courses.listAll, {})).toMatchObject([{ spotsPerSession: null }]);

  // Saving something else leaves it without a limit, and it can be given one.
  await admin.mutation(api.courses.update, { id, patch: { weeks: 9 } });
  expect(await admin.query(api.courses.get, { id })).toMatchObject({ spotsPerSession: null });
  await admin.mutation(api.courses.update, { id, patch: { spotsPerSession: 10 } });
  expect(await admin.query(api.courses.get, { id })).toMatchObject({ spotsPerSession: 10 });
});

test("the placeholder seed fills an empty table once", async () => {
  const t = setup();

  expect(await t.mutation(internal.seed.seedPlaceholderCourses, {})).toEqual({
    inserted: DEMO_COURSES.length,
  });
  expect(await t.mutation(internal.seed.seedPlaceholderCourses, {})).toEqual({ inserted: 0 });

  const listed = await t.query(api.courses.listPublic, {});
  expect(listed.map((course) => course.slug).toSorted()).toEqual(
    // Its draft is only for the admin.
    DEMO_COURSES.filter((course) => course.status !== "draft")
      .map((course) => course.slug)
      .toSorted(),
  );
});

test("the seed leaves a table alone once Sofie has entered courses, even deleted ones", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const id = await admin.mutation(api.courses.create, { course: fields({}) });
  await admin.mutation(api.courses.remove, { id });

  expect(await t.mutation(internal.seed.seedPlaceholderCourses, {})).toEqual({ inserted: 0 });
  expect(await t.query(api.courses.listPublic, {})).toEqual([]);
});

test("a course that is already over can be added as closed, a record of a past round, but not as open", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const past = fields({ slug: "tjejtraning-host-2020", startDate: "2020-09-02" });

  expect(
    await rejectionOf(admin.mutation(api.courses.create, { course: { ...past, status: "open" } })),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["PAST_COURSE_NOT_CLOSED"] });
  const id = await admin.mutation(api.courses.create, {
    course: { ...past, slug: null, status: "closed" },
  });

  expect(await admin.query(api.courses.get, { id })).toMatchObject({
    slug: "tjejtraning-2020",
    status: "closed",
  });
  // Its texts can still be edited; its status can't go back to open.
  await admin.mutation(api.courses.update, { id, patch: { title: { en: "Old", sv: "Gammal" } } });
  expect(
    await rejectionOf(admin.mutation(api.courses.update, { id, patch: { status: "open" } })),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["PAST_COURSE_NOT_CLOSED"] });
});

test("moving an open course's dates into the past is refused", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const id = await admin.mutation(api.courses.create, { course: fields({}) });

  expect(
    await rejectionOf(
      admin.mutation(api.courses.update, { id, patch: { startDate: "2020-09-02" } }),
    ),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["PAST_COURSE_NOT_CLOSED"] });
});
