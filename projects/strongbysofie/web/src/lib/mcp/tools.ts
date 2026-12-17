/**
 * The admin MCP server's tools: their names, what they tell an agent, the
 * JSON Schema of their arguments, and how arguments become the call
 * `mcp.callTool` takes. Courses only (and, to read, the venues a course can
 * be at); nothing about bookings, customers, settings or emails.
 *
 * The schemas check the arguments' shape (types, required keys, no unknown
 * keys) and fill in what the admin form fills in: English that repeats the
 * Swedish, the default venue (`venueId: null`), `draft` as the status, an
 * id for a new session day. Whether the course itself is valid (times, prices,
 * weeks, a past round that isn't closed, …) is the backend's own
 * `courseRules`, the same as for the admin form, so a rejected course
 * comes back with the same problem codes.
 */
import type { api } from "@strongbysofie/backend/convex/_generated/api";
import { COURSE_KINDS, COURSE_STATUSES } from "@strongbysofie/backend/src/courseRules";
import type { Localized } from "@strongbysofie/backend/src/courses";
import { MAX_MCP_BATCH, MCP_TOOLS } from "@strongbysofie/backend/src/mcpTokens";
import type { McpToolName } from "@strongbysofie/backend/src/mcpTokens";
import type { FunctionArgs } from "convex/server";
import { z } from "zod";

/** One tool call as `mcp.callTool` takes it. */
export type McpCall = FunctionArgs<typeof api.mcp.callTool>["call"];

type NewCourse = Extract<McpCall, { tool: "create_course" }>["course"];

type CoursePatch = Extract<McpCall, { tool: "update_course" }>["patch"];

/** Both languages; English left out (or empty) repeats the Swedish, as in the admin form. */
const localizedInput = z
  .strictObject({
    en: z
      .string()
      .optional()
      .describe("English. Leave it out to show the Swedish text to English readers too."),
    sv: z.string().describe("Swedish, the site's main language. Required."),
  })
  .transform((text): Localized => ({
    en: (text.en ?? "").trim() === "" ? text.sv.trim() : (text.en ?? "").trim(),
    sv: text.sv.trim(),
  }));

const sessionInput = z.strictObject({
  endTime: z.string().describe('When the class ends, "HH:MM", after startTime, e.g. "19:15".'),
  id: z
    .string()
    .optional()
    .describe(
      "Leave out for a new session day. When updating a course, keep the id get_course gave each day that stays: bookings point at it.",
    ),
  note: localizedInput
    .nullable()
    .optional()
    .describe('A short note shown with the day, e.g. { "sv": "Bara mammor", "en": "Mums only" }.'),
  startTime: z
    .string()
    .describe('When the class starts, "HH:MM" (24-hour, Swedish time), e.g. "18:00".'),
  weekday: z
    .literal([1, 2, 3, 4, 5, 6, 7])
    .describe("ISO weekday the class meets on: 1 = Monday … 7 = Sunday."),
});

/** A new session day gets a short random id, as in the admin form. */
function newSessionId() {
  return crypto.randomUUID().slice(0, 8);
}

const sessionsInput = z
  .array(sessionInput)
  .describe(
    "The session days: one entry per weekday the course meets, each with its time. A participant books one or more of them. A single class has exactly one.",
  )
  .transform((sessions) =>
    sessions.map((session) => ({
      endTime: session.endTime,
      id: session.id ?? newSessionId(),
      note: session.note ?? null,
      startTime: session.startTime,
      weekday: session.weekday,
    })),
  );

const pricesInput = z
  .array(
    z.strictObject({
      amountSek: z.number().describe("The price in whole Swedish kronor, VAT included."),
      sessionsPerWeek: z
        .number()
        .describe("How many of the course's session days a week this price is for: 1, 2, …"),
    }),
  )
  .describe(
    "One price per number of session days a week someone can book, e.g. 960 kr for one day a week and 1650 kr for two. A course with one session day has one price, for 1.",
  );

const fieldDescriptions = {
  kind: "mammatraning: postnatal training, babies welcome. tjejtraning: women's muay thai at a higher pace, without babies.",
  spotsPerSession:
    "How many participants each session day takes, counted per day (8 means 8 on Tuesdays and 8 on Thursdays). null: no limit.",
  startDate:
    '"YYYY-MM-DD": the first class. For a round it is one of its weekdays; for a single class it is the class\'s date.',
  status:
    "draft: only admins see it (the default, so a person reviews it first). open: shown and bookable. full: shown, not bookable. closed: finished, not bookable; also how a past round is recorded.",
  summary: "A few warm sentences in Sofie's voice (\"du\"), shown on the course's card.",
  title: 'e.g. { "sv": "Mammaträning vår", "en": "Postnatal training, spring" }.',
  venueId:
    "Where it is: a venue's id from list_venues. Leave it out for the default venue (where Sofie's classes usually are, Malmö Muay Thai).",
  weeks: "How many weeks the round runs (usually 6). A single class is 1.",
} as const satisfies Record<string, string>;

const newCourseInput = z
  .strictObject({
    kind: z.enum(COURSE_KINDS).describe(fieldDescriptions.kind),
    prices: pricesInput,
    sessions: sessionsInput,
    spotsPerSession: z.number().nullable().describe(fieldDescriptions.spotsPerSession),
    startDate: z.string().describe(fieldDescriptions.startDate),
    status: z.enum(COURSE_STATUSES).optional().describe(fieldDescriptions.status),
    summary: localizedInput.describe(fieldDescriptions.summary),
    title: localizedInput.describe(fieldDescriptions.title),
    venueId: z.string().optional().describe(fieldDescriptions.venueId),
    weeks: z.number().describe(fieldDescriptions.weeks),
  })
  .transform((course): NewCourse => ({
    kind: course.kind,
    prices: course.prices,
    sessions: course.sessions,
    spotsPerSession: course.spotsPerSession,
    startDate: course.startDate,
    status: course.status ?? "draft",
    summary: course.summary,
    title: course.title,
    venueId: course.venueId ?? null,
    weeks: course.weeks,
  }));

const coursePatchInput = z
  .strictObject({
    kind: z.enum(COURSE_KINDS).optional().describe(fieldDescriptions.kind),
    prices: pricesInput.optional().describe("Replaces every price."),
    sessions: sessionsInput
      .optional()
      .describe(
        "Replaces every session day. Keep the ids of the days that stay; a day someone has booked can't be dropped.",
      ),
    spotsPerSession: z.number().nullable().optional().describe(fieldDescriptions.spotsPerSession),
    startDate: z.string().optional().describe(fieldDescriptions.startDate),
    status: z.enum(COURSE_STATUSES).optional().describe(fieldDescriptions.status),
    summary: localizedInput.optional().describe(fieldDescriptions.summary),
    title: localizedInput.optional().describe(fieldDescriptions.title),
    venueId: z
      .string()
      .nullable()
      .optional()
      .describe(
        "Moves the course to this venue (an id from list_venues); null: the default venue.",
      ),
    weeks: z.number().optional().describe(fieldDescriptions.weeks),
  })
  .refine((patch) => Object.keys(patch).length > 0, "The patch names no field to change.")
  .transform((patch): CoursePatch => patch);

const courseId = z.string().describe("The course's id, from list_courses.");

const RECORDING_PAST_ROUNDS =
  "To record one of Sofie's past rounds (to keep it and copy it later), create it with status closed and its real past dates, prices and spots; a course that is already over can't be saved as anything but closed.";

/** Each tool's arguments: what an agent sends, and the call it becomes. */
const toolInputs = {
  create_course: z
    .strictObject({ course: newCourseInput })
    .transform((args): McpCall => ({ course: args.course, tool: "create_course" })),
  create_courses: z
    .strictObject({
      courses: z
        .array(newCourseInput)
        .min(1)
        .max(MAX_MCP_BATCH)
        .describe(`1 to ${MAX_MCP_BATCH} courses, each as create_course takes it.`),
    })
    .transform((args): McpCall => ({ courses: args.courses, tool: "create_courses" })),
  delete_course: z
    .strictObject({ id: courseId })
    .transform((args): McpCall => ({ id: args.id, tool: "delete_course" })),
  get_course: z
    .strictObject({ id: courseId })
    .transform((args): McpCall => ({ id: args.id, tool: "get_course" })),
  list_courses: z
    .strictObject({
      when: z
        .enum(["all", "past", "upcoming"])
        .optional()
        .describe(
          "past: courses whose last class has been; upcoming: the rest (running or not started yet); all (default).",
        ),
    })
    .transform((args): McpCall => ({ tool: "list_courses", when: args.when ?? "all" })),
  list_venues: z.strictObject({}).transform((): McpCall => ({ tool: "list_venues" })),
  set_course_status: z
    .strictObject({
      id: courseId,
      status: z.enum(COURSE_STATUSES).describe(fieldDescriptions.status),
    })
    .transform((args): McpCall => ({
      id: args.id,
      status: args.status,
      tool: "set_course_status",
    })),
  update_course: z
    .strictObject({ id: courseId, patch: coursePatchInput })
    .transform((args): McpCall => ({ id: args.id, patch: args.patch, tool: "update_course" })),
} as const satisfies Record<McpToolName, z.ZodType<McpCall>>;

/** How the server describes itself to an agent when it connects (`initialize`). */
export const SERVER_INSTRUCTIONS = `Manage the courses of Strong by Sofie, Sofie's muay thai-based training in Malmö (strongbysofie.se), as one of its admins.

- A course is a round of training (usually 6 weeks) on one or more weekdays: mammatraning (postnatal training, babies welcome) or tjejtraning (women's muay thai without babies). A single class is a course of 1 week with one session day.
- Participants book one or more of a course's session days; the price follows how many days a week (one price per number). spotsPerSession is the places on each day, counted per day.
- Status: draft (only admins see it; new courses start here so a person reviews them), open (bookable), full (shown, not bookable), closed (finished). ${RECORDING_PAST_ROUNDS}
- Texts are Swedish first ("sv"); English ("en") may be left out to repeat the Swedish. Write in Sofie's warm voice.
- Each course's address (slug) follows its Swedish title and start year. A draft's is provisional; publishing reserves it (numbered if another course has it), and renaming a published course moves it, while its old addresses keep redirecting. bookingUrl links by course id, the address that never changes.
- Each course is at a venue. Sofie's classes are all at one place, the default venue (Malmö Muay Thai), which a course gets when you leave venueId out; list_venues shows the venues and their ids. Venues are added and edited by an admin at /admin/venues, and an edit there moves every course at that venue.
- You can only manage courses: nothing about bookings, participants or payments is available. Every call is logged and shown to the admins.`;

/** A tool as `tools/list` lists it. */
export type McpToolDefinition = {
  annotations: {
    destructiveHint: boolean;
    idempotentHint: boolean;
    openWorldHint: boolean;
    readOnlyHint: boolean;
  };
  description: string;
  inputSchema: z.core.JSONSchema.JSONSchema;
  name: McpToolName;
  title: string;
};

const toolTexts = {
  create_course: {
    description: `Add one course. Its status is draft unless you set one, so a person can review it at /admin before it is published; its address (slug) is made automatically, and it is at the default venue unless you give a venueId from list_venues. A course that breaks a rule comes back with problem codes and nothing is saved. ${RECORDING_PAST_ROUNDS}`,
    title: "Create a course",
  },
  create_courses: {
    description: `Add up to ${MAX_MCP_BATCH} courses at once, e.g. a term's rounds or Sofie's past rounds. All or nothing: every course is checked first; if any breaks a rule, none is created and each gets its result (created, rejected with problem codes, or not_created because another one was rejected), so fix those and send the whole batch again. Courses with the same title and year get numbered slugs (-2, -3, …) once published; drafts may share one. ${RECORDING_PAST_ROUNDS}`,
    title: "Create several courses",
  },
  delete_course: {
    description:
      "Remove a course from the site and from every list (soft delete; its bookings keep it). A course people have booked (booked or paid) can only be deleted once it is closed. To hide a course for now, set its status to draft instead.",
    title: "Delete a course",
  },
  get_course: {
    description:
      "One course by id, with its session days (and places left on each), prices, status, dates and how many bookings hold a place. Never who booked.",
    title: "Get a course",
  },
  list_courses: {
    description:
      "Every course, drafts included, earliest start first: id, slug, status, start and end date, weeks, session days with places left, prices, its venue (venueId and the venue's name, address and city), and how many bookings hold a place (a count, never who). Filter with when: past or upcoming.",
    title: "List courses",
  },
  list_venues: {
    description:
      "The venues a course can be at, the default first: id (a course's venueId), name, address, city, whether it is the default (what a new course gets without a venueId) and how many courses are at it. Read-only: an admin adds and edits venues at /admin/venues.",
    title: "List venues",
  },
  set_course_status: {
    description:
      "Set a course's status: draft (hidden), open (bookable), full (shown, not bookable) or closed (finished). A course that is already over can only be closed.",
    title: "Set a course's status",
  },
  update_course: {
    description:
      "Change some of a course's fields: only the keys in patch change. Arrays (sessions, prices) are replaced whole. The slug follows the Swedish title and start year: a published course renamed gets a new one, and its old address redirects. Checked with the same rules as the admin form; a rejected patch changes nothing.",
    title: "Update a course",
  },
} as const satisfies Record<McpToolName, { description: string; title: string }>;

const toolHints = {
  create_course: { destructiveHint: false, idempotentHint: false, readOnlyHint: false },
  create_courses: { destructiveHint: false, idempotentHint: false, readOnlyHint: false },
  delete_course: { destructiveHint: true, idempotentHint: true, readOnlyHint: false },
  get_course: { destructiveHint: false, idempotentHint: true, readOnlyHint: true },
  list_courses: { destructiveHint: false, idempotentHint: true, readOnlyHint: true },
  list_venues: { destructiveHint: false, idempotentHint: true, readOnlyHint: true },
  set_course_status: { destructiveHint: false, idempotentHint: true, readOnlyHint: false },
  update_course: { destructiveHint: false, idempotentHint: true, readOnlyHint: false },
} as const satisfies Record<McpToolName, Omit<McpToolDefinition["annotations"], "openWorldHint">>;

/** Every tool, as `tools/list` answers it. */
export function mcpToolDefinitions(): Array<McpToolDefinition> {
  return MCP_TOOLS.map((name) => ({
    annotations: { ...toolHints[name], openWorldHint: false },
    description: toolTexts[name].description,
    inputSchema: z.toJSONSchema(toolInputs[name], { io: "input" }),
    name,
    title: toolTexts[name].title,
  }));
}

/** Whether `name` is one of the tools. */
export function isMcpToolName(name: string): name is McpToolName {
  return MCP_TOOLS.some((tool) => tool === name);
}

/** A tool call's arguments read: the call, or what is wrong with them, one line each. */
export type ParsedToolCall = { call: McpCall; ok: true } | { issues: Array<string>; ok: false };

/** Reads `args` (`tools/call`'s `arguments`; none is `{}`) for the tool `name`. */
export function parseToolCall(opts: { args: unknown; name: McpToolName }): ParsedToolCall {
  const parsed = toolInputs[opts.name].safeParse(opts.args ?? {});
  if (parsed.success) {
    return { call: parsed.data, ok: true };
  }
  return {
    issues: parsed.error.issues.map((issue) => {
      const path = issue.path.map(String).join(".");
      return path === "" ? issue.message : `${path}: ${issue.message}`;
    }),
    ok: false,
  };
}
