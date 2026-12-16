import { COURSE_PROBLEMS } from "@strongbysofie/backend/src/courseRules";
import type { CourseProblem } from "@strongbysofie/backend/src/courseRules";
import { ConvexError } from "convex/values";
import { z } from "zod";

import { m } from "@/paraglide/messages";

const problemMessages = {
  PAST_COURSE_NOT_CLOSED: m.admin_problem_past_course_not_closed,
  PRICE_DUPLICATE: m.admin_problem_price_duplicate,
  PRICE_INVALID: m.admin_problem_price_invalid,
  PRICES_EMPTY: m.admin_problem_prices_empty,
  SESSION_ID_DUPLICATE: m.admin_problem_session_id_duplicate,
  SESSION_TIME_INVALID: m.admin_problem_session_time_invalid,
  SESSIONS_EMPTY: m.admin_problem_sessions_empty,
  SLUG_INVALID: m.admin_problem_slug_invalid,
  SLUG_TAKEN: m.admin_problem_slug_taken,
  SPOTS_INVALID: m.admin_problem_spots_invalid,
  START_DATE_INVALID: m.admin_problem_start_date_invalid,
  TEXT_MISSING: m.admin_problem_text_missing,
  VENUE_MISSING: m.admin_problem_venue_missing,
  WEEKS_INVALID: m.admin_problem_weeks_invalid,
} as const satisfies Record<CourseProblem, () => string>;

const courseErrorData = z.union([
  z.object({
    code: z.literal("COURSE_REJECTED"),
    problems: z.array(z.enum(COURSE_PROBLEMS)),
  }),
  z.object({ code: z.literal("COURSE_NOT_FOUND") }),
]);

/**
 * A readable message for a failed course save or delete: each problem the
 * backend found (`courses.ts`), or `fallback` for anything else.
 */
export function courseErrorMessage(opts: { error: Error; fallback: string }) {
  if (!(opts.error instanceof ConvexError)) {
    return opts.fallback;
  }
  const parsed = courseErrorData.safeParse(opts.error.data);
  if (!parsed.success) {
    return opts.fallback;
  }
  const data = parsed.data;
  return data.code === "COURSE_REJECTED"
    ? data.problems.map((problem) => problemMessages[problem]()).join(" ")
    : m.admin_course_not_found();
}
