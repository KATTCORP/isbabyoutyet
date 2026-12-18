/**
 * The admin MCP server's backend: what the web app's `/api/mcp` calls for
 * an AI agent holding an admin's personal access token (`mcpTokens.ts`).
 *
 * These functions are public, like `bookings.byToken`: the token is the key,
 * and each one checks it itself, in the same transaction as what it does.
 * They take the token, never its hash (a leaked hash must not work as a
 * key), hash it and look it up by the hash. A call is refused, without
 * saying why, unless the token has a token's shape, is known, isn't revoked
 * or expired, and belongs to an account that is still an admin. Each token
 * may make `MCP_RATE_LIMIT` calls a minute.
 *
 * The tools are about courses only, and go through the same code as the
 * admin's course form (`courses.ts`, `courseRules.ts`). Nothing here reads
 * or answers a participant's details. Every tool call is logged in
 * `mcpAuditLog`, without the token.
 */
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { COURSE_PROBLEMS, hasEnded, lastSessionDate } from "../src/courseRules";
import {
  MAX_MCP_BATCH,
  MCP_AUDIT_RETENTION_DAYS,
  MCP_RATE_LIMIT,
  hashMcpToken,
  isMcpToken,
  mcpTokenState,
} from "../src/mcpTokens";
import type { McpCallOutcome, McpToolName } from "../src/mcpTokens";
import { stockholmDate } from "../src/timeZone";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import {
  coursePatchProblems,
  createCourse,
  getLiveCourse,
  latestVenue,
  listLiveCourses,
  newCourseProblems,
  patchCourse,
  removeCourse,
} from "./courses";
import type { NewCourse } from "./courses";
import {
  sessionsWithSpotsLeft,
  spotHoldingBookings,
  spotsPerSession,
  takenBySession,
} from "./courseSpots";
import {
  courseFieldsValidator,
  courseKindValidator,
  coursePriceValidator,
  courseSessionValidator,
  courseStatusValidator,
  courseVenueValidator,
  localizedValidator,
  spotsPerSessionValidator,
} from "./courseValidators";
import { mcpToolNameValidator } from "./mcpValidators";

/** Why an MCP write was refused: a `CourseProblem`, or a removed day that has bookings. */
export const MCP_COURSE_PROBLEMS = [...COURSE_PROBLEMS, "SESSION_HAS_BOOKINGS"] as const;

export type McpCourseProblem = (typeof MCP_COURSE_PROBLEMS)[number];

const mcpCourseProblemValidator = v.union(
  ...MCP_COURSE_PROBLEMS.map((problem) => v.literal(problem)),
);

/** A course as the tools answer it: the course and counts, never who booked. */
const mcpCourseValidator = v.object({
  // Bookings that hold a place (booked or paid): a count, never who.
  activeBookings: v.number(),
  // The day of its last class, `YYYY-MM-DD`.
  endDate: v.union(v.string(), v.null()),
  id: v.id("courses"),
  kind: courseKindValidator,
  prices: v.array(coursePriceValidator),
  sessions: v.array(courseSessionValidator.extend({ spotsLeft: v.union(v.number(), v.null()) })),
  slug: v.string(),
  spotsPerSession: spotsPerSessionValidator,
  startDate: v.string(),
  status: courseStatusValidator,
  summary: localizedValidator,
  title: localizedValidator,
  updatedAt: v.number(),
  venue: courseVenueValidator,
  weeks: v.number(),
});

export type McpCourse = Infer<typeof mcpCourseValidator>;

/**
 * A new course from an agent: every field but the slug, which is always
 * made. `venue: null` is the venue of the open (or draft or full) course that
 * starts last (`latestVenue`).
 */
const mcpNewCourseValidator = courseFieldsValidator
  .omit("slug", "venue")
  .extend({ venue: v.union(courseVenueValidator, v.null()) });

/** Some of a course's fields from an agent; an omitted key stays as it is. */
const mcpCoursePatchValidator = courseFieldsValidator.omit("slug").partial();

type McpNewCourse = Infer<typeof mcpNewCourseValidator>;

/** `course` as `createCourse` takes it: a made slug, and its venue filled in. */
async function newCourse(ctx: MutationCtx, course: McpNewCourse): Promise<NewCourse> {
  return { ...course, slug: null, venue: course.venue ?? (await latestVenue(ctx)) };
}

/** Which courses `list_courses` answers: over (`past`), not over yet (`upcoming`), or all. */
const listWhenValidator = v.union(v.literal("all"), v.literal("past"), v.literal("upcoming"));

/** One tool call, its arguments already in the shape the web app's schemas make. */
const mcpCallValidator = v.union(
  v.object({ tool: v.literal("list_courses"), when: listWhenValidator }),
  v.object({ id: v.string(), tool: v.literal("get_course") }),
  v.object({ course: mcpNewCourseValidator, tool: v.literal("create_course") }),
  v.object({ courses: v.array(mcpNewCourseValidator), tool: v.literal("create_courses") }),
  v.object({
    id: v.string(),
    // A sparse patch, as `courses.update` takes it, without the slug.
    patch: mcpCoursePatchValidator,
    tool: v.literal("update_course"),
  }),
  v.object({ id: v.string(), status: courseStatusValidator, tool: v.literal("set_course_status") }),
  v.object({ id: v.string(), tool: v.literal("delete_course") }),
);

export type McpCall = Infer<typeof mcpCallValidator>;

/** What became of one course of a `create_courses` batch. */
const batchItemValidator = v.union(
  v.object({ course: mcpCourseValidator, index: v.number(), status: v.literal("created") }),
  v.object({
    index: v.number(),
    problems: v.array(mcpCourseProblemValidator),
    status: v.literal("rejected"),
  }),
  // Valid, but not created because another course in the batch was rejected.
  v.object({ index: v.number(), status: v.literal("not_created") }),
);

const mcpToolResultValidator = v.union(
  v.object({
    ok: v.literal(true),
    value: v.union(
      v.object({ courses: v.array(mcpCourseValidator) }),
      v.object({ course: mcpCourseValidator }),
      v.object({ created: v.number(), results: v.array(batchItemValidator) }),
      v.object({ deleted: v.id("courses") }),
    ),
  }),
  v.object({
    error: v.union(
      v.object({ code: v.literal("COURSE_NOT_FOUND") }),
      v.object({
        code: v.literal("COURSE_REJECTED"),
        problems: v.array(mcpCourseProblemValidator),
      }),
      v.object({ activeBookings: v.number(), code: v.literal("COURSE_HAS_BOOKINGS") }),
      v.object({ code: v.literal("BATCH_REJECTED"), results: v.array(batchItemValidator) }),
      v.object({ code: v.literal("BATCH_SIZE_INVALID"), max: v.number() }),
    ),
    ok: v.literal(false),
  }),
);

export type McpToolResult = Infer<typeof mcpToolResultValidator>;

const refusedValidators = [
  v.object({ status: v.literal("unauthorized") }),
  v.object({ retryAfterSeconds: v.number(), status: v.literal("rate_limited") }),
] as const;

/** Whether a request may go on: `ok`, or why not (`401` / `429` at `/api/mcp`). */
const mcpAccessValidator = v.union(v.object({ status: v.literal("ok") }), ...refusedValidators);

export type McpAccess = Infer<typeof mcpAccessValidator>;

type Refused = Exclude<McpAccess, { status: "ok" }>;

type Authorized = { status: "ok"; token: Doc<"mcpTokens"> };

const UNAUTHORIZED: Refused = { status: "unauthorized" };

/**
 * Checks `token` and counts the call against its rate limit, in the
 * calling mutation's transaction. Only a token's hash is ever looked up.
 */
async function authorize(ctx: MutationCtx, token: string): Promise<Authorized | Refused> {
  if (!isMcpToken(token)) {
    return UNAUTHORIZED;
  }
  const tokenHash = await hashMcpToken(token);
  const row = await ctx.db
    .query("mcpTokens")
    .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
    .unique();
  const now = Date.now();
  if (!row || mcpTokenState({ now, token: row }) !== "active") {
    return UNAUTHORIZED;
  }
  // Losing admin rights cuts every token off at once.
  const profile = await ctx.db.get("userProfiles", row.profileId);
  if (profile?.isAdmin !== true) {
    return UNAUTHORIZED;
  }
  const windowEnds = row.rateWindowStartedAt + MCP_RATE_LIMIT.windowMs;
  const newWindow = now >= windowEnds;
  if (!newWindow && row.rateWindowCalls >= MCP_RATE_LIMIT.calls) {
    return { retryAfterSeconds: Math.ceil((windowEnds - now) / 1000), status: "rate_limited" };
  }
  await ctx.db.patch("mcpTokens", row._id, {
    lastUsedAt: now,
    rateWindowCalls: newWindow ? 1 : row.rateWindowCalls + 1,
    rateWindowStartedAt: newWindow ? now : row.rateWindowStartedAt,
  });
  return { status: "ok", token: row };
}

/** A course as a tool answers it, with its places left and how many bookings hold one. */
async function toMcpCourse(ctx: Pick<QueryCtx, "db">, course: Doc<"courses">): Promise<McpCourse> {
  const held = await spotHoldingBookings(ctx, course._id);
  const sessions = sessionsWithSpotsLeft({ course, taken: takenBySession(held) });
  return {
    activeBookings: held.length,
    endDate: lastSessionDate(course),
    id: course._id,
    kind: course.kind,
    prices: course.prices.toSorted((a, b) => a.amountSek - b.amountSek),
    sessions,
    slug: course.slug,
    spotsPerSession: spotsPerSession(course),
    startDate: course.startDate,
    status: course.status,
    summary: course.summary,
    title: course.title,
    updatedAt: course.updatedAt,
    venue: course.venue,
    weeks: course.weeks,
  };
}

/** What a tool did: its result, and what the audit log keeps of it. */
type ToolOutcome = {
  courseIds: Array<Id<"courses">>;
  outcome: McpCallOutcome;
  problems: Array<string>;
  result: McpToolResult;
};

function succeeded(opts: {
  courseIds: Array<Id<"courses">>;
  value: Extract<McpToolResult, { ok: true }>["value"];
}): ToolOutcome {
  return {
    courseIds: opts.courseIds,
    outcome: "ok",
    problems: [],
    result: { ok: true, value: opts.value },
  };
}

const NOT_FOUND: ToolOutcome = {
  courseIds: [],
  outcome: "not_found",
  problems: ["COURSE_NOT_FOUND"],
  result: { error: { code: "COURSE_NOT_FOUND" }, ok: false },
};

function courseRejected(opts: {
  courseId: Id<"courses"> | null;
  problems: Array<McpCourseProblem>;
}): ToolOutcome {
  return {
    courseIds: opts.courseId === null ? [] : [opts.courseId],
    outcome: "rejected",
    problems: opts.problems,
    result: { error: { code: "COURSE_REJECTED", problems: opts.problems }, ok: false },
  };
}

async function listCourses(
  ctx: MutationCtx,
  when: Infer<typeof listWhenValidator>,
): Promise<ToolOutcome> {
  const today = stockholmDate(Date.now());
  const courses = (await listLiveCourses(ctx)).filter((course) => {
    const ended = hasEnded({ course, today });
    return when === "all" || (when === "past" ? ended : !ended);
  });
  return succeeded({
    courseIds: [],
    value: { courses: await Promise.all(courses.map((course) => toMcpCourse(ctx, course))) },
  });
}

async function getCourse(ctx: MutationCtx, id: string): Promise<ToolOutcome> {
  const course = await getLiveCourse(ctx, id);
  if (!course) {
    return NOT_FOUND;
  }
  return succeeded({ courseIds: [course._id], value: { course: await toMcpCourse(ctx, course) } });
}

async function createOne(ctx: MutationCtx, sent: McpNewCourse): Promise<ToolOutcome> {
  const course = await newCourse(ctx, sent);
  const problems = await newCourseProblems(ctx, course);
  if (problems.length > 0) {
    return courseRejected({ courseId: null, problems });
  }
  const id = await createCourse(ctx, course);
  return succeeded({ courseIds: [id], value: { course: await createdCourse(ctx, id) } });
}

/** A course this transaction has just inserted, as a tool answers it. */
async function createdCourse(ctx: MutationCtx, id: Id<"courses">) {
  const course = await ctx.db.get("courses", id);
  if (!course) {
    throw new Error(`Course ${id} was just created but can't be read`);
  }
  return await toMcpCourse(ctx, course);
}

/**
 * All or nothing: every course is checked first, and either all are
 * created or none is, with a result per course either way. A batch an
 * agent sends again after fixing one course never creates the rest twice.
 */
async function createMany(ctx: MutationCtx, sent: Array<McpNewCourse>): Promise<ToolOutcome> {
  if (sent.length === 0 || sent.length > MAX_MCP_BATCH) {
    return {
      courseIds: [],
      outcome: "rejected",
      problems: ["BATCH_SIZE_INVALID"],
      result: { error: { code: "BATCH_SIZE_INVALID", max: MAX_MCP_BATCH }, ok: false },
    };
  }
  // Those without a venue all get the one before the batch, not each other's.
  const courses = await Promise.all(sent.map((course) => newCourse(ctx, course)));
  const checked = await Promise.all(courses.map((course) => newCourseProblems(ctx, course)));
  if (checked.some((problems) => problems.length > 0)) {
    const results = checked.map((problems, index) =>
      problems.length > 0
        ? { index, problems, status: "rejected" as const }
        : { index, status: "not_created" as const },
    );
    return {
      courseIds: [],
      outcome: "rejected",
      problems: [...new Set(checked.flat())],
      result: { error: { code: "BATCH_REJECTED", results }, ok: false },
    };
  }
  const ids: Array<Id<"courses">> = [];
  // One after the other, so each published course's slug sees the ones
  // before it (`-2`, `-3`, …). Drafts share theirs until published.
  for (const course of courses) {
    ids.push(await createCourse(ctx, course));
  }
  const results = await Promise.all(
    ids.map(async (id, index) => ({
      course: await createdCourse(ctx, id),
      index,
      status: "created" as const,
    })),
  );
  return succeeded({ courseIds: ids, value: { created: ids.length, results } });
}

/** Session days the patch drops that a booking still holds a place on. */
async function droppedBookedSessions(
  ctx: MutationCtx,
  opts: { course: Doc<"courses">; sessions: ReadonlyArray<{ id: string }> | undefined },
) {
  if (opts.sessions === undefined) {
    return [];
  }
  const kept = new Set(opts.sessions.map((session) => session.id));
  const booked = takenBySession(await spotHoldingBookings(ctx, opts.course._id));
  return opts.course.sessions.filter((session) => !kept.has(session.id) && booked.has(session.id));
}

async function updateCourse(
  ctx: MutationCtx,
  opts: { id: string; patch: Infer<typeof mcpCoursePatchValidator> },
): Promise<ToolOutcome> {
  const course = await getLiveCourse(ctx, opts.id);
  if (!course) {
    return NOT_FOUND;
  }
  const dropped = await droppedBookedSessions(ctx, { course, sessions: opts.patch.sessions });
  const problems: Array<McpCourseProblem> = [
    ...(await coursePatchProblems(ctx, { course, patch: opts.patch })),
    ...(dropped.length > 0 ? (["SESSION_HAS_BOOKINGS"] as const) : []),
  ];
  if (problems.length > 0) {
    return courseRejected({ courseId: course._id, problems });
  }
  await patchCourse(ctx, { course, patch: opts.patch });
  return getCourse(ctx, course._id);
}

/**
 * Soft delete, like `courses.remove`. A course that people have booked
 * (booked or paid) is only deleted once it is `closed`, so an agent can't
 * make a running course disappear from under its participants.
 */
async function deleteCourse(ctx: MutationCtx, id: string): Promise<ToolOutcome> {
  const course = await getLiveCourse(ctx, id);
  if (!course) {
    return NOT_FOUND;
  }
  const activeBookings = (await spotHoldingBookings(ctx, course._id)).length;
  if (activeBookings > 0 && course.status !== "closed") {
    return {
      courseIds: [course._id],
      outcome: "rejected",
      problems: ["COURSE_HAS_BOOKINGS"],
      result: { error: { activeBookings, code: "COURSE_HAS_BOOKINGS" }, ok: false },
    };
  }
  await removeCourse(ctx, course._id);
  return succeeded({ courseIds: [course._id], value: { deleted: course._id } });
}

async function runTool(ctx: MutationCtx, call: McpCall): Promise<ToolOutcome> {
  switch (call.tool) {
    case "list_courses": {
      return await listCourses(ctx, call.when);
    }
    case "get_course": {
      return await getCourse(ctx, call.id);
    }
    case "create_course": {
      return await createOne(ctx, call.course);
    }
    case "create_courses": {
      return await createMany(ctx, call.courses);
    }
    case "update_course": {
      return await updateCourse(ctx, { id: call.id, patch: call.patch });
    }
    case "set_course_status": {
      return await updateCourse(ctx, { id: call.id, patch: { status: call.status } });
    }
    case "delete_course": {
      return await deleteCourse(ctx, call.id);
    }
  }
}

/** Writes one call to the audit log: who, which tool, which courses, how it ended. */
async function logCall(
  ctx: MutationCtx,
  opts: { outcome: Omit<ToolOutcome, "result">; token: Doc<"mcpTokens">; tool: McpToolName },
) {
  await ctx.db.insert("mcpAuditLog", {
    courseIds: opts.outcome.courseIds,
    outcome: opts.outcome.outcome,
    problems: opts.outcome.problems,
    profileId: opts.token.profileId,
    tokenId: opts.token._id,
    tool: opts.tool,
  });
}

/**
 * Checks the token for a request that calls no tool (`initialize`,
 * `tools/list`, `ping`, notifications). It counts against the rate limit
 * and sets the token's "last used", but isn't logged.
 */
export const authenticate = mutation({
  args: { token: v.string() },
  handler: async (ctx, args): Promise<McpAccess> => {
    const access = await authorize(ctx, args.token);
    return access.status === "ok" ? { status: "ok" } : access;
  },
  returns: mcpAccessValidator,
});

/**
 * Runs one tool call as the token's admin and logs it, in one transaction:
 * the token is checked in the same transaction as the write.
 */
export const callTool = mutation({
  args: { call: mcpCallValidator, token: v.string() },
  handler: async (ctx, args) => {
    const access = await authorize(ctx, args.token);
    if (access.status !== "ok") {
      return access;
    }
    const outcome = await runTool(ctx, args.call);
    await logCall(ctx, { outcome, token: access.token, tool: args.call.tool });
    return { result: outcome.result, status: "done" as const };
  },
  returns: v.union(
    v.object({ result: mcpToolResultValidator, status: v.literal("done") }),
    ...refusedValidators,
  ),
});

/**
 * Logs a tool call whose arguments the web app refused before they got
 * here (they didn't fit the tool's schema), after checking the token like
 * any other call.
 */
export const recordInvalidCall = mutation({
  args: { token: v.string(), tool: mcpToolNameValidator },
  handler: async (ctx, args): Promise<McpAccess> => {
    const access = await authorize(ctx, args.token);
    if (access.status !== "ok") {
      return access;
    }
    await logCall(ctx, {
      outcome: { courseIds: [], outcome: "invalid_arguments", problems: [] },
      token: access.token,
      tool: args.tool,
    });
    return { status: "ok" };
  },
  returns: mcpAccessValidator,
});

/** How many old calls one run deletes before it schedules the next. */
const PRUNE_BATCH = 500;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deletes logged calls older than `MCP_AUDIT_RETENTION_DAYS` (daily, `crons.ts`). */
export const pruneAuditLog = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - MCP_AUDIT_RETENTION_DAYS * DAY_MS;
    const old = await ctx.db
      .query("mcpAuditLog")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", cutoff))
      .take(PRUNE_BATCH);
    for (const call of old) {
      await ctx.db.delete("mcpAuditLog", call._id);
    }
    if (old.length === PRUNE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.mcp.pruneAuditLog, {});
    }
    return { deleted: old.length };
  },
  returns: v.object({ deleted: v.number() }),
});
