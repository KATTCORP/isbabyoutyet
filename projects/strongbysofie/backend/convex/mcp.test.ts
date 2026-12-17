import { convexTest } from "convex-test";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";
import { DEMO_BOOKINGS } from "../src/demoData";
import { MCP_RATE_LIMIT, newMcpToken } from "../src/mcpTokens";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { McpCall, McpToolResult } from "./mcp";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  TEST_VENUE,
  insertDefaultVenue,
  modules,
  registerComponents,
  signedInUser,
} from "./test.setup";

/** 16 December 2026, 11:00 in Stockholm. */
const NOW = new Date("2026-12-16T10:00:00.000Z");

/** A backend on 16 December 2026, with fake timers so tests can move the clock. */
async function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  const t = convexTest(schema, modules);
  registerComponents(t);
  await insertDefaultVenue(t);
  return makeResource({ t }, () => {
    vi.useRealTimers();
  });
}

type TestConvex = Awaited<ReturnType<typeof setup>>["t"];
type NewCourse = Extract<McpCall, { tool: "create_course" }>["course"];
type CallAnswer = FunctionReturnType<typeof api.mcp.callTool>;
type TokenArgs = FunctionArgs<typeof api.mcpTokens.create>;

type AdminWithToken = {
  admin: Awaited<ReturnType<typeof signedInUser>>;
  token: string;
  tokenId: Id<"mcpTokens">;
};

/** A signed-in admin and one API key of theirs. */
async function adminWithToken(t: TestConvex, email = "sofie@example.com"): Promise<AdminWithToken> {
  const admin = await signedInUser(t, { email, isAdmin: true });
  const args: TokenArgs = { lifetimeDays: 90, name: "Claude" };
  const made = await admin.mutation(api.mcpTokens.create, args);
  return { admin, token: made.token, tokenId: made.id };
}

/** A tjejträning round: Wednesdays from 1 September 2027, eight weeks, 12 a day. */
function course(overrides: Partial<NewCourse>): NewCourse {
  return {
    kind: "tjejtraning",
    prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "19:00", id: "wed", note: null, startTime: "18:00", weekday: 3 }],
    spotsPerSession: 12,
    startDate: "2027-09-01",
    status: "draft",
    summary: { en: "Pads and kicks.", sv: "Mittsar och sparkar." },
    title: { en: "Women's muay thai, autumn", sv: "Tjejträning höst" },
    venueId: null,
    weeks: 8,
    ...overrides,
  };
}

/** Sofie's autumn 2025 round, over long ago: a record of a past round. */
function pastRound(overrides: Partial<NewCourse>) {
  return course({
    kind: "mammatraning",
    startDate: "2025-09-02",
    status: "closed",
    title: { en: "Postnatal training, autumn", sv: "Mammaträning höst" },
    weeks: 6,
    ...overrides,
  });
}

async function callTool(t: TestConvex, opts: { call: McpCall; token: string }) {
  return await t.mutation(api.mcp.callTool, { call: opts.call, token: opts.token });
}

/** The tool's result, for a call the token is allowed to make. */
function resultOf(answer: CallAnswer): McpToolResult {
  if (answer.status !== "done") {
    throw new Error(`expected the call to run, got ${answer.status}`);
  }
  return answer.result;
}

async function run(t: TestConvex, opts: { call: McpCall; token: string }) {
  return resultOf(await callTool(t, opts));
}

/** The value of a call that went through. */
async function value(t: TestConvex, opts: { call: McpCall; token: string }) {
  const result = await run(t, opts);
  if (!result.ok) {
    throw new Error(`expected the call to succeed, got ${JSON.stringify(result.error)}`);
  }
  return result.value;
}

async function created(t: TestConvex, opts: { course: NewCourse; token: string }) {
  const answer = await value(t, {
    call: { course: opts.course, tool: "create_course" },
    token: opts.token,
  });
  if (!("course" in answer)) {
    throw new Error("expected a course");
  }
  return answer.course;
}

async function listed(t: TestConvex, opts: { token: string; when: "all" | "past" | "upcoming" }) {
  const answer = await value(t, {
    call: { tool: "list_courses", when: opts.when },
    token: opts.token,
  });
  if (!("courses" in answer)) {
    throw new Error("expected courses");
  }
  return answer.courses;
}

async function auditLog(t: TestConvex) {
  return await t.run(async (ctx) => await ctx.db.query("mcpAuditLog").collect());
}

const LIST: McpCall = { tool: "list_courses", when: "all" };

test("a request without a token's shape, or with a token nobody has, is refused without saying why", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);

  for (const wrong of ["", "Bearer x", token.slice(0, -1), `${token}x`, newMcpToken()]) {
    expect(await t.mutation(api.mcp.authenticate, { token: wrong })).toEqual({
      status: "unauthorized",
    });
    expect(await callTool(t, { call: LIST, token: wrong })).toEqual({ status: "unauthorized" });
    expect(
      await t.mutation(api.mcp.recordInvalidCall, { token: wrong, tool: "list_courses" }),
    ).toEqual({ status: "unauthorized" });
  }
  expect(await auditLog(t)).toEqual([]);
  expect(await t.mutation(api.mcp.authenticate, { token })).toEqual({ status: "ok" });
});

test("a revoked token stops working at once", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token, tokenId } = await adminWithToken(t);
  expect(await callTool(t, { call: LIST, token })).toMatchObject({ status: "done" });

  await admin.mutation(api.mcpTokens.revoke, { id: tokenId });

  expect(await t.mutation(api.mcp.authenticate, { token })).toEqual({ status: "unauthorized" });
  expect(await callTool(t, { call: LIST, token })).toEqual({ status: "unauthorized" });
});

test("a token stops working when it expires", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);

  vi.setSystemTime(NOW.getTime() + 89 * 24 * 60 * 60 * 1000);
  expect(await t.mutation(api.mcp.authenticate, { token })).toEqual({ status: "ok" });
  vi.setSystemTime(NOW.getTime() + 90 * 24 * 60 * 60 * 1000);
  expect(await t.mutation(api.mcp.authenticate, { token })).toEqual({ status: "unauthorized" });
});

test("an admin who loses admin rights loses every token's access at once", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const setAdmin = async (isAdmin: boolean) => {
    await t.run(async (ctx) => {
      for (const profile of await ctx.db.query("userProfiles").collect()) {
        await ctx.db.patch("userProfiles", profile._id, { isAdmin });
      }
    });
  };

  await setAdmin(false);
  expect(await callTool(t, { call: LIST, token })).toEqual({ status: "unauthorized" });

  await setAdmin(true);
  expect(await callTool(t, { call: LIST, token })).toMatchObject({ status: "done" });
});

test("each token may make 120 calls a minute; the next waits for the window to end", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const other = await adminWithToken(t, "co-admin@example.com");

  for (let call = 0; call < MCP_RATE_LIMIT.calls; call++) {
    expect(await t.mutation(api.mcp.authenticate, { token })).toEqual({ status: "ok" });
  }
  vi.setSystemTime(NOW.getTime() + 20_000);
  expect(await t.mutation(api.mcp.authenticate, { token })).toEqual({
    retryAfterSeconds: 40,
    status: "rate_limited",
  });
  expect(await callTool(t, { call: LIST, token })).toEqual({
    retryAfterSeconds: 40,
    status: "rate_limited",
  });
  // Another token has its own limit, and a refused call isn't logged.
  expect(await t.mutation(api.mcp.authenticate, { token: other.token })).toEqual({ status: "ok" });
  expect(await auditLog(t)).toEqual([]);

  vi.setSystemTime(NOW.getTime() + 60_000);
  expect(await callTool(t, { call: LIST, token })).toMatchObject({ status: "done" });
});

test("a request sets the token's last use; only tool calls are logged", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);
  expect((await admin.query(api.mcpTokens.list, {}))?.[0]?.lastUsedAt).toBeNull();

  vi.setSystemTime(NOW.getTime() + 5000);
  await t.mutation(api.mcp.authenticate, { token });

  expect((await admin.query(api.mcpTokens.list, {}))?.[0]?.lastUsedAt).toBe(NOW.getTime() + 5000);
  expect(await auditLog(t)).toEqual([]);
});

test("list_courses answers every live course, drafts included, with its places, and no one's details", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const draft = await created(t, { course: course({}), token });
  const gone = await created(t, { course: course({ startDate: "2027-10-06" }), token });
  await admin.mutation(api.courses.remove, { id: gone.id });

  const courses = await listed(t, { token, when: "all" });

  expect(courses.map((listedCourse) => listedCourse.id)).toContain(draft.id);
  expect(courses.map((listedCourse) => listedCourse.id)).not.toContain(gone.id);
  expect(courses.map((listedCourse) => listedCourse.startDate)).toEqual(
    courses.map((listedCourse) => listedCourse.startDate).toSorted(),
  );
  const autumn = courses.find((listedCourse) => listedCourse.slug === "mammatraning-host-2026");
  expect(autumn).toMatchObject({
    endDate: "2026-12-17",
    spotsPerSession: 8,
    status: "full",
    weeks: 6,
  });
  expect(autumn?.activeBookings).toBeGreaterThan(0);
  expect(autumn?.sessions.map((session) => session.spotsLeft)).toEqual([0, 0]);
  expect(draft).toMatchObject({ activeBookings: 0, endDate: "2027-10-20", status: "draft" });

  const text = JSON.stringify(courses);
  const bookings = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
  expect(bookings).toHaveLength(DEMO_BOOKINGS.length);
  for (const booking of bookings) {
    const personal = [
      booking.participant.email,
      booking.participant.name,
      booking.participant.address.street,
      booking.reference,
      booking.accessTokenHash,
    ];
    for (const detail of personal) {
      expect(text).not.toContain(detail);
    }
  }
  for (const booking of DEMO_BOOKINGS) {
    expect(text).not.toContain(booking.personalNumber);
  }
  for (const forbidden of ["personalNumber", "participant", "email", "reference", "accessToken"]) {
    expect(text).not.toContain(forbidden);
  }
});

test("list_courses tells past rounds from those still to come", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const past = await created(t, { course: pastRound({}), token });
  // Started last month, ends tomorrow: still running, so not past.
  const running = await created(t, {
    course: course({ startDate: "2026-11-11", status: "open", weeks: 6 }),
    token,
  });
  const later = await created(t, { course: course({}), token });

  const ids = async (when: "all" | "past" | "upcoming") =>
    (await listed(t, { token, when })).map((listedCourse) => listedCourse.id);

  expect(await ids("past")).toEqual([past.id]);
  expect(await ids("upcoming")).toEqual([running.id, later.id]);
  expect(await ids("all")).toEqual([past.id, running.id, later.id]);
});

test("get_course answers one live course, and not found for anything else", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);
  const made = await created(t, { course: course({}), token });

  expect(await value(t, { call: { id: made.id, tool: "get_course" }, token })).toEqual({
    course: made,
  });
  await admin.mutation(api.courses.remove, { id: made.id });
  for (const id of [made.id, "not-an-id"]) {
    expect(await run(t, { call: { id, tool: "get_course" }, token })).toEqual({
      error: { code: "COURSE_NOT_FOUND" },
      ok: false,
    });
  }
});

test("create_course adds the course with a slug made from its title and year", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);

  const first = await created(t, { course: course({}), token });
  const second = await created(t, { course: course({}), token });
  const open = await created(t, { course: course({ status: "open" }), token });
  const openToo = await created(t, { course: course({ status: "open" }), token });

  // Drafts hold no address, so they share one; published courses are numbered.
  expect(first).toMatchObject({ slug: "tjejtraning-host-2027", status: "draft" });
  expect(second.slug).toBe("tjejtraning-host-2027");
  expect(open.slug).toBe("tjejtraning-host-2027");
  expect(openToo.slug).toBe("tjejtraning-host-2027-2");
  // The admin sees what the agent made.
  expect(await admin.query(api.courses.get, { id: first.id })).toMatchObject({
    slug: "tjejtraning-host-2027",
    title: { sv: "Tjejträning höst" },
  });
});

test("create_course refuses a course that breaks the admin form's rules, with its problem codes", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);

  const result = await run(t, {
    call: {
      course: course({
        prices: [],
        sessions: [{ endTime: "17:00", id: "wed", note: null, startTime: "18:00", weekday: 3 }],
      }),
      tool: "create_course",
    },
    token,
  });

  expect(result).toEqual({
    error: { code: "COURSE_REJECTED", problems: ["SESSION_TIME_INVALID", "PRICES_EMPTY"] },
    ok: false,
  });
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
});

test("a past round can be recorded as closed, but not as open, full or a draft", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);

  const record = await created(t, { course: pastRound({}), token });
  expect(record).toMatchObject({ endDate: "2025-10-08", slug: "mammatraning-host-2025" });

  for (const status of ["open", "full", "draft"] as const) {
    expect(
      await run(t, { call: { course: pastRound({ status }), tool: "create_course" }, token }),
    ).toEqual({
      error: { code: "COURSE_REJECTED", problems: ["PAST_COURSE_NOT_CLOSED"] },
      ok: false,
    });
  }
});

test("a recorded past round is never shown to the public as bookable and takes no booking", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const record = await created(t, { course: pastRound({}), token });

  const publicCourses = await t.query(api.courses.listPublic, {});
  expect(publicCourses.map((publicCourse) => [publicCourse.slug, publicCourse.status])).toEqual([
    ["mammatraning-host-2025", "closed"],
  ]);
  const booking = t.mutation(api.bookings.start, {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId: record.id,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Gatan 1" },
      email: "anna@example.com",
      firstName: "Anna",
      lastName: "Andersson",
      personalNumber: "18900101-9802",
    },
    sessionIds: ["wed"],
  });
  await expect(booking).rejects.toMatchObject({
    data: { code: "BOOKING_REJECTED", problems: ["COURSE_NOT_OPEN"] },
  });
});

test("create_courses imports several past rounds of the same name, numbering their slugs", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);

  const answer = await value(t, {
    call: {
      courses: [
        pastRound({}),
        pastRound({ startDate: "2025-10-21" }),
        pastRound({ startDate: "2025-11-25", weeks: 3 }),
        pastRound({ startDate: "2024-09-03" }),
      ],
      tool: "create_courses",
    },
    token,
  });

  expect(answer).toMatchObject({ created: 4 });
  if (!("results" in answer)) {
    throw new Error("expected results");
  }
  expect(answer.results.map((item) => [item.index, item.status])).toEqual([
    [0, "created"],
    [1, "created"],
    [2, "created"],
    [3, "created"],
  ]);
  expect(
    answer.results.map((item) => (item.status === "created" ? item.course.slug : null)),
  ).toEqual([
    "mammatraning-host-2025",
    "mammatraning-host-2025-2",
    "mammatraning-host-2025-3",
    "mammatraning-host-2024",
  ]);
  expect(await listed(t, { token, when: "past" })).toHaveLength(4);
});

test("create_courses is all or nothing: one bad course creates none, and each gets its result", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);

  const result = await run(t, {
    call: {
      courses: [
        course({}),
        pastRound({ status: "open" }),
        course({ title: { en: "", sv: " " }, weeks: 0 }),
      ],
      tool: "create_courses",
    },
    token,
  });

  expect(result).toEqual({
    error: {
      code: "BATCH_REJECTED",
      results: [
        { index: 0, status: "not_created" },
        { index: 1, problems: ["PAST_COURSE_NOT_CLOSED"], status: "rejected" },
        { index: 2, problems: ["TEXT_MISSING", "WEEKS_INVALID"], status: "rejected" },
      ],
    },
    ok: false,
  });
  expect(await admin.query(api.courses.listAll, {})).toEqual([]);
});

test("create_courses takes one to fifty courses", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const tooMany = Array.from({ length: 51 }, () => course({}));

  for (const courses of [[], tooMany]) {
    expect(await run(t, { call: { courses, tool: "create_courses" }, token })).toEqual({
      error: { code: "BATCH_SIZE_INVALID", max: 50 },
      ok: false,
    });
  }
});

/** A course that is open now, with one booking on its Wednesdays. */
async function bookedCourse(t: TestConvex, token: string) {
  const made = await created(t, {
    course: course({
      prices: [
        { amountSek: 1200, sessionsPerWeek: 1 },
        { amountSek: 2000, sessionsPerWeek: 2 },
      ],
      sessions: [
        { endTime: "19:00", id: "wed", note: null, startTime: "18:00", weekday: 3 },
        { endTime: "19:00", id: "fri", note: null, startTime: "18:00", weekday: 5 },
      ],
      status: "open",
    }),
    token,
  });
  await t.mutation(api.bookings.start, {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId: made.id,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Gatan 1" },
      email: "anna@example.com",
      firstName: "Anna",
      lastName: "Andersson",
      personalNumber: "18900101-9802",
    },
    sessionIds: ["wed"],
  });
  return made;
}

test("update_course changes only what the patch names, through the course rules", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const made = await created(t, { course: course({}), token });

  const answer = await value(t, {
    call: { id: made.id, patch: { spotsPerSession: null, weeks: 10 }, tool: "update_course" },
    token,
  });
  expect(answer).toEqual({
    course: {
      ...made,
      endDate: "2027-11-03",
      sessions: [{ ...made.sessions[0], spotsLeft: null }],
      spotsPerSession: null,
      updatedAt: NOW.getTime(),
      weeks: 10,
    },
  });

  expect(
    await run(t, { call: { id: made.id, patch: { prices: [] }, tool: "update_course" }, token }),
  ).toEqual({ error: { code: "COURSE_REJECTED", problems: ["PRICES_EMPTY"] }, ok: false });
  expect(
    await run(t, { call: { id: "nope", patch: { weeks: 2 }, tool: "update_course" }, token }),
  ).toEqual({ error: { code: "COURSE_NOT_FOUND" }, ok: false });
});

test("update_course won't drop a session day someone has booked", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const made = await bookedCourse(t, token);
  const [wednesday, friday] = made.sessions;
  if (!wednesday || !friday) {
    throw new Error("expected two days");
  }
  const { spotsLeft: _wedLeft, ...wed } = wednesday;
  const { spotsLeft: _friLeft, ...fri } = friday;

  expect(
    await run(t, {
      call: { id: made.id, patch: { sessions: [fri] }, tool: "update_course" },
      token,
    }),
  ).toEqual({ error: { code: "COURSE_REJECTED", problems: ["SESSION_HAS_BOOKINGS"] }, ok: false });

  const kept = await value(t, {
    call: {
      id: made.id,
      patch: { sessions: [{ ...wed, startTime: "17:30" }] },
      tool: "update_course",
    },
    token,
  });
  expect(kept).toMatchObject({
    course: { sessions: [{ id: "wed", spotsLeft: 11, startTime: "17:30" }] },
  });
});

test("set_course_status opens, fills and closes a course, but never reopens one that is over", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const made = await created(t, { course: course({}), token });
  const record = await created(t, { course: pastRound({}), token });

  for (const status of ["open", "full", "closed", "draft"] as const) {
    expect(
      await value(t, { call: { id: made.id, status, tool: "set_course_status" }, token }),
    ).toMatchObject({ course: { status } });
  }
  expect(
    await run(t, { call: { id: record.id, status: "open", tool: "set_course_status" }, token }),
  ).toEqual({
    error: { code: "COURSE_REJECTED", problems: ["PAST_COURSE_NOT_CLOSED"] },
    ok: false,
  });
  // Editing only the texts of a past round is fine.
  expect(
    await value(t, {
      call: {
        id: record.id,
        patch: { summary: { en: "Done!", sv: "Klart!" } },
        tool: "update_course",
      },
      token,
    }),
  ).toMatchObject({ course: { summary: { sv: "Klart!" } } });
});

test("delete_course removes a course nobody has booked, or one that is closed", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const empty = await created(t, { course: course({}), token });
  const booked = await bookedCourse(t, token);

  expect(await value(t, { call: { id: empty.id, tool: "delete_course" }, token })).toEqual({
    deleted: empty.id,
  });
  expect(await run(t, { call: { id: booked.id, tool: "delete_course" }, token })).toEqual({
    error: { activeBookings: 1, code: "COURSE_HAS_BOOKINGS" },
    ok: false,
  });

  await value(t, { call: { id: booked.id, status: "closed", tool: "set_course_status" }, token });
  expect(await value(t, { call: { id: booked.id, tool: "delete_course" }, token })).toEqual({
    deleted: booked.id,
  });
  expect(await listed(t, { token, when: "all" })).toEqual([]);
  expect(await run(t, { call: { id: booked.id, tool: "delete_course" }, token })).toEqual({
    error: { code: "COURSE_NOT_FOUND" },
    ok: false,
  });
});

test("every tool call is logged with its token, tool, courses and outcome, never the token", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token, tokenId } = await adminWithToken(t);
  const made = await created(t, { course: course({}), token });
  await run(t, { call: { id: made.id, patch: { prices: [] }, tool: "update_course" }, token });
  await run(t, { call: { id: "nope", tool: "get_course" }, token });
  await t.mutation(api.mcp.recordInvalidCall, { token, tool: "create_courses" });
  await run(t, { call: LIST, token });

  const log = await auditLog(t);
  expect(
    log.map((call) => ({
      courseIds: call.courseIds,
      outcome: call.outcome,
      problems: call.problems,
      tokenId: call.tokenId,
      tool: call.tool,
    })),
  ).toEqual([
    { courseIds: [made.id], outcome: "ok", problems: [], tokenId, tool: "create_course" },
    {
      courseIds: [made.id],
      outcome: "rejected",
      problems: ["PRICES_EMPTY"],
      tokenId,
      tool: "update_course",
    },
    {
      courseIds: [],
      outcome: "not_found",
      problems: ["COURSE_NOT_FOUND"],
      tokenId,
      tool: "get_course",
    },
    { courseIds: [], outcome: "invalid_arguments", problems: [], tokenId, tool: "create_courses" },
    { courseIds: [], outcome: "ok", problems: [], tokenId, tool: "list_courses" },
  ]);
  const stored = JSON.stringify(
    await t.run(async (ctx) => [
      await ctx.db.query("mcpAuditLog").collect(),
      await ctx.db.query("mcpTokens").collect(),
    ]),
  );
  expect(stored).not.toContain(token);
  expect(stored).not.toContain(token.slice(12));

  const shown = await admin.query(api.mcpTokens.recentCalls, {});
  expect(shown?.map((call) => call.tool)).toEqual([
    "list_courses",
    "create_courses",
    "get_course",
    "update_course",
    "create_course",
  ]);
  expect(shown?.[4]).toMatchObject({
    courseCount: 1,
    courses: [{ id: made.id, title: "Tjejträning höst" }],
    outcome: "ok",
    token: { name: "Claude", prefix: token.slice(0, 12) },
  });
});

test("the audit log keeps 90 days", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  await run(t, { call: LIST, token });
  vi.setSystemTime(NOW.getTime() + 10 * 24 * 60 * 60 * 1000);
  await run(t, { call: LIST, token });

  vi.setSystemTime(NOW.getTime() + 95 * 24 * 60 * 60 * 1000);
  expect(await t.mutation(internal.mcp.pruneAuditLog, {})).toEqual({ deleted: 1 });
  expect(await auditLog(t)).toHaveLength(1);
});

test("a long backlog of old calls is pruned in batches", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { tokenId } = await adminWithToken(t);
  await t.run(async (ctx) => {
    const token = await ctx.db.get("mcpTokens", tokenId);
    if (!token) {
      throw new Error("expected the token");
    }
    for (let call = 0; call < 501; call++) {
      await ctx.db.insert("mcpAuditLog", {
        courseIds: [],
        outcome: "ok",
        problems: [],
        profileId: token.profileId,
        tokenId,
        tool: "list_courses",
      });
    }
  });
  vi.setSystemTime(NOW.getTime() + 91 * 24 * 60 * 60 * 1000);

  expect(await t.mutation(internal.mcp.pruneAuditLog, {})).toEqual({ deleted: 500 });
  await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  expect(await auditLog(t)).toEqual([]);
});

test("list_venues answers every venue, the default first, with how many courses are at each", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);
  const park = await admin.mutation(api.venues.create, {
    venue: { address: "Pildammsvägen 1", city: "Malmö", name: "Pildammsparken" },
  });
  await created(t, { course: course({}), token });

  expect(await value(t, { call: { tool: "list_venues" }, token })).toEqual({
    venues: [
      expect.objectContaining({ ...TEST_VENUE, courses: 1, isDefault: true }),
      expect.objectContaining({ _id: park, courses: 0, isDefault: false, name: "Pildammsparken" }),
    ],
  });
  expect((await auditLog(t)).at(-1)).toMatchObject({ outcome: "ok", tool: "list_venues" });
});

test("create_course puts a course without a venueId at the default venue, or at the one it names", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);
  const park = await admin.mutation(api.venues.create, {
    venue: { address: "Pildammsvägen 1", city: "Malmö", name: "Pildammsparken" },
  });

  const atDefault = await created(t, { course: course({}), token });
  const atPark = await created(t, { course: course({ venueId: park }), token });

  expect(atDefault.venue).toEqual(TEST_VENUE);
  expect(atPark).toMatchObject({
    venue: { address: "Pildammsvägen 1", city: "Malmö", name: "Pildammsparken" },
    venueId: park,
  });
});

test("a venueId that is no venue's is refused with VENUE_MISSING, on create and update", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { token } = await adminWithToken(t);
  const made = await created(t, { course: course({}), token });

  expect(
    await run(t, { call: { course: course({ venueId: "nope" }), tool: "create_course" }, token }),
  ).toEqual({ error: { code: "COURSE_REJECTED", problems: ["VENUE_MISSING"] }, ok: false });
  expect(
    await run(t, {
      call: { id: made.id, patch: { venueId: "nope" }, tool: "update_course" },
      token,
    }),
  ).toEqual({ error: { code: "COURSE_REJECTED", problems: ["VENUE_MISSING"] }, ok: false });
});

test("update_course moves a course to another venue, and venueId null back to the default", async () => {
  await using backend = await setup();
  const t = backend.t;
  const { admin, token } = await adminWithToken(t);
  const park = await admin.mutation(api.venues.create, {
    venue: { address: "Pildammsvägen 1", city: "Malmö", name: "Pildammsparken" },
  });
  const made = await created(t, { course: course({}), token });

  const moved = await value(t, {
    call: { id: made.id, patch: { venueId: park }, tool: "update_course" },
    token,
  });
  expect(moved).toMatchObject({ course: { venue: { name: "Pildammsparken" }, venueId: park } });
  const back = await value(t, {
    call: { id: made.id, patch: { venueId: null }, tool: "update_course" },
    token,
  });
  expect(back).toMatchObject({ course: { venue: TEST_VENUE } });
});
