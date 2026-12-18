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

/** `spotsPerSession`: how many participants each session day takes; `null` is no limit. */
export const spotsPerSessionValidator = v.union(v.number(), v.null());

/** What an admin edits (`CourseFields`): a public course without its id, any status. */
export const courseFieldsValidator = v.object({
  kind: courseKindValidator,
  prices: v.array(coursePriceValidator),
  sessions: v.array(courseSessionValidator),
  slug: v.string(),
  spotsPerSession: spotsPerSessionValidator,
  startDate: v.string(),
  status: courseStatusValidator,
  summary: localizedValidator,
  title: localizedValidator,
  venue: courseVenueValidator,
  weeks: v.number(),
});

/**
 * Some of a course's fields, as `courses.update`'s `patch` (an omitted key
 * stays as it is), for the code that saves such a patch. The same sparse
 * patch `courses.update` spells out field by field.
 */
export const coursePatchValidator = courseFieldsValidator.partial();

/** `PublicCourseSession`: a session day with the places left on it (`null` is no limit). */
const publicCourseSessionValidator = courseSessionValidator.extend({
  spotsLeft: v.union(v.number(), v.null()),
});

/** `SellerVat` (`src/seller.ts`). */
export const sellerVatValidator = v.union(
  v.object({ registered: v.literal(false) }),
  v.object({ ratePercent: v.number(), registered: v.literal(true) }),
);

/** `PublicCourse`, what `courses.listPublic` answers. */
export const publicCourseValidator = courseFieldsValidator.omit("sessions", "status").extend({
  id: v.string(),
  priceVat: v.union(sellerVatValidator, v.null()),
  sessions: v.array(publicCourseSessionValidator),
  status: publicCourseStatusValidator,
});

/**
 * A `courses` row without its system fields: `courseFieldsValidator`, except
 * that rows saved before courses had a limit have no `spotsPerSession`.
 */
export const storedCourseFieldsValidator = courseFieldsValidator.omit("spotsPerSession").extend({
  /**
   * @todo Rows written before this field existed lack it, and reads treat
   * that as `null` (no limit). Backfill `null` into those rows, then replace
   * this with `spotsPerSessionValidator`.
   */
  spotsPerSession: v.optional(spotsPerSessionValidator),
});
