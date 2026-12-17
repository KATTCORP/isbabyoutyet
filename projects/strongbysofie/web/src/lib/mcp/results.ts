/**
 * What a tool call answers an agent: MCP's `CallToolResult`, with the
 * backend's result both as JSON text (`content`) and as
 * `structuredContent`. A course gets its admin and booking links; a
 * rejection says what each problem code means, so the agent can fix it.
 */
import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";

/** What `mcp.callTool` answers. */
export type CallToolAnswer = FunctionReturnType<typeof api.mcp.callTool>;

/** A tool's result, for a call the token was allowed to make. */
export type McpToolResult = Extract<CallToolAnswer, { status: "done" }>["result"];

type McpCourse = Extract<
  Extract<McpToolResult, { ok: true }>["value"],
  { course: unknown }
>["course"];

type McpCourseProblem = Extract<
  Extract<McpToolResult, { ok: false }>["error"],
  { code: "COURSE_REJECTED" }
>["problems"][number];

/** What each problem code means, for an agent to fix the course. */
const PROBLEM_HELP = {
  PAST_COURSE_NOT_CLOSED:
    "The course is already over (its last class is before today). A past round can only be saved with status closed.",
  PRICE_DUPLICATE: "Two prices are for the same number of session days a week.",
  PRICE_INVALID:
    "A price's amountSek isn't a whole number of kronor from 0, or its sessionsPerWeek isn't a whole number from 1.",
  PRICES_EMPTY: "The course has no price.",
  SESSION_HAS_BOOKINGS:
    "The patch drops a session day that people have booked. Keep that day (with its id).",
  SESSION_ID_DUPLICATE: "Two session days share an id, or one has an empty id.",
  SESSION_TIME_INVALID:
    "A session day's startTime or endTime isn't \"HH:MM\", or it doesn't end after it starts.",
  SESSIONS_EMPTY: "The course has no session day.",
  SLUG_INVALID: "The slug isn't lowercase words joined by dashes.",
  SLUG_TAKEN: "Another course already has this slug.",
  SPOTS_INVALID: "spotsPerSession isn't a whole number above zero (or null for no limit).",
  START_DATE_INVALID: 'startDate isn\'t a real date written "YYYY-MM-DD".',
  TEXT_MISSING: "The Swedish (or English) title or summary is empty.",
  VENUE_MISSING:
    "venueId isn't the id of a venue: use one from list_venues, or leave it out for the default venue.",
  WEEKS_INVALID: "weeks isn't a whole number above zero.",
} as const satisfies Record<McpCourseProblem, string>;

/**
 * Where the course is edited, and where it is booked (`null` while it is a
 * draft): by its id, which outlives renames and redirects to the slug.
 */
type CourseLinks = { adminUrl: string; bookingUrl: string | null };

function withLinks(opts: { course: McpCourse; siteOrigin: string }): McpCourse & CourseLinks {
  const course = opts.course;
  return {
    ...course,
    adminUrl: `${opts.siteOrigin}/admin/courses/${course.id}`,
    bookingUrl: course.status === "draft" ? null : `${opts.siteOrigin}/book/${course.id}`,
  };
}

type McpValue = Extract<McpToolResult, { ok: true }>["value"];

type McpError = Extract<McpToolResult, { ok: false }>["error"];

type LinkedCourse = McpCourse & CourseLinks;

type BatchItem = Extract<McpValue, { results: unknown }>["results"][number];

/**
 * A tool's value as answered: every course with its links.
 *
 * @internal Exported for tests.
 */
export type LinkedValue =
  | { courses: Array<LinkedCourse> }
  | { course: LinkedCourse }
  | {
      created: number;
      results: Array<
        | Exclude<BatchItem, { status: "created" }>
        | (Omit<Extract<BatchItem, { status: "created" }>, "course"> & { course: LinkedCourse })
      >;
    }
  | Extract<McpValue, { deleted: unknown }>
  | Extract<McpValue, { venues: unknown }>;

/**
 * Why a call didn't go through, as `structuredContent`.
 *
 * @internal Exported for tests.
 */
export type ErrorContent = {
  error: McpError | { code: "INVALID_ARGUMENTS"; issues: ReadonlyArray<string> };
};

/** The value with each course's links. */
function linked(opts: { siteOrigin: string; value: McpValue }): LinkedValue {
  const siteOrigin = opts.siteOrigin;
  const value = opts.value;
  if ("courses" in value) {
    return { courses: value.courses.map((course) => withLinks({ course, siteOrigin })) };
  }
  if ("course" in value) {
    return { course: withLinks({ course: value.course, siteOrigin }) };
  }
  if ("results" in value) {
    return {
      created: value.created,
      results: value.results.map((item) =>
        item.status === "created"
          ? { ...item, course: withLinks({ course: item.course, siteOrigin }) }
          : item,
      ),
    };
  }
  return value;
}

/** MCP's `CallToolResult`. */
export type CallToolResult = {
  content: Array<{ text: string; type: "text" }>;
  isError: boolean;
  structuredContent: ErrorContent | LinkedValue;
};

function problemLines(problems: ReadonlyArray<McpCourseProblem>) {
  return problems.map((problem) => `- ${problem}: ${PROBLEM_HELP[problem]}`);
}

/** Why a call didn't go through, in words, before the error's JSON. */
function errorSummary(error: McpError): Array<string> {
  switch (error.code) {
    case "COURSE_NOT_FOUND": {
      return ["No live course has that id. list_courses gives the ids."];
    }
    case "COURSE_REJECTED": {
      return ["The course breaks these rules; nothing was saved:", ...problemLines(error.problems)];
    }
    case "COURSE_HAS_BOOKINGS": {
      return [
        `${error.activeBookings} booking(s) hold a place on this course. Close it (set_course_status closed) before deleting it, or set it to draft to hide it.`,
      ];
    }
    case "BATCH_REJECTED": {
      const problems = [
        ...new Set(
          error.results.flatMap((item) => (item.status === "rejected" ? item.problems : [])),
        ),
      ];
      return [
        "No course was created: these courses break rules (see results). Fix them and send the whole batch again.",
        ...problemLines(problems),
      ];
    }
    case "BATCH_SIZE_INVALID": {
      return [`Send between 1 and ${error.max} courses.`];
    }
  }
}

function json(value: ErrorContent | LinkedValue) {
  return JSON.stringify(value, null, 2);
}

/** A tool's result as MCP answers it. */
export function callToolResult(opts: {
  result: McpToolResult;
  siteOrigin: string;
}): CallToolResult {
  const result = opts.result;
  if (result.ok) {
    const value = linked({ siteOrigin: opts.siteOrigin, value: result.value });
    return {
      content: [{ text: json(value), type: "text" }],
      isError: false,
      structuredContent: value,
    };
  }
  const structured: ErrorContent = { error: result.error };
  return {
    content: [
      { text: [...errorSummary(result.error), "", json(structured)].join("\n"), type: "text" },
    ],
    isError: true,
    structuredContent: structured,
  };
}

/** A call whose arguments don't fit the tool's schema: what to fix. */
export function invalidArgumentsResult(issues: ReadonlyArray<string>): CallToolResult {
  return {
    content: [
      {
        text: [
          "The arguments don't fit the tool's input schema; nothing was done:",
          ...issues.map((issue) => `- ${issue}`),
        ].join("\n"),
        type: "text",
      },
    ],
    isError: true,
    structuredContent: { error: { code: "INVALID_ARGUMENTS", issues } },
  };
}
