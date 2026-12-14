import { v } from "convex/values";

/** Text in both site languages (`Localized`). */
export const localizedValidator = v.object({ en: v.string(), sv: v.string() });

/** ISO weekday, 1 = Monday … 7 = Sunday (`Weekday`). */
export const weekdayValidator = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
  v.literal(5),
  v.literal(6),
  v.literal(7),
);

/** `CourseSession`: one weekday the course meets. */
export const courseSessionValidator = v.object({
  endTime: v.string(),
  id: v.string(),
  note: v.union(localizedValidator, v.null()),
  startTime: v.string(),
  weekday: weekdayValidator,
});

/** `CoursePrice`, in whole kronor. */
export const coursePriceValidator = v.object({
  amountSek: v.number(),
  sessionsPerWeek: v.number(),
});

/** `CourseVenue`. */
export const courseVenueValidator = v.object({
  address: v.string(),
  city: v.string(),
  name: v.string(),
});

export const courseKindValidator = v.union(v.literal("mammatraning"), v.literal("tjejtraning"));

export const publicCourseStatusValidator = v.union(
  v.literal("open"),
  v.literal("full"),
  v.literal("closed"),
);

/** `CourseStatus`: drafts never reach the public site. */
export const courseStatusValidator = v.union(v.literal("draft"), publicCourseStatusValidator);

/** What an admin edits (`CourseFields`): a public course without its id, any status. */
export const courseFieldsValidator = v.object({
  kind: courseKindValidator,
  prices: v.array(coursePriceValidator),
  sessions: v.array(courseSessionValidator),
  slug: v.string(),
  startDate: v.string(),
  status: courseStatusValidator,
  summary: localizedValidator,
  title: localizedValidator,
  venue: courseVenueValidator,
  weeks: v.number(),
});

/** `PublicCourse`, what `courses.listPublic` answers. */
export const publicCourseValidator = courseFieldsValidator
  .omit("status")
  .extend({ id: v.string(), status: publicCourseStatusValidator });
