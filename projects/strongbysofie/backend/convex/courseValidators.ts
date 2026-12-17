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

/** `CourseVenue`: where a course is, as the public site, emails and calendars show it. */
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

/**
 * What an admin edits (`CourseFields`): a public course without its id, any
 * status, and its venue by id (`venues` table).
 */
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
  venueId: v.id("venues"),
  weeks: v.number(),
});

/**
 * A venue as a course is saved with it: a venue's id, or `null` for the
 * default venue (`venues.ts`).
 */
export const courseVenueChoiceValidator = v.union(v.id("venues"), v.null());

/**
 * Some of a course's fields, as `courses.update`'s `patch` (an omitted key
 * stays as it is), for the code that saves such a patch. The same sparse
 * patch `courses.update` spells out field by field; `venueId: null` moves
 * the course to the default venue.
 */
export const coursePatchValidator = courseFieldsValidator
  .omit("venueId")
  .extend({ venueId: courseVenueChoiceValidator })
  .partial();

/** `PublicCourseSession`: a session day with the places left on it (`null` is no limit). */
const publicCourseSessionValidator = courseSessionValidator.extend({
  spotsLeft: v.union(v.number(), v.null()),
});

/** `PublicCourse`, what `courses.listPublic` answers. */
export const publicCourseValidator = courseFieldsValidator
  .omit("sessions", "status", "venueId")
  .extend({
    id: v.string(),
    sessions: v.array(publicCourseSessionValidator),
    status: publicCourseStatusValidator,
    venue: courseVenueValidator,
  });

/**
 * A `courses` row without its system fields: `courseFieldsValidator`, except
 * that rows saved before courses had a limit have no `spotsPerSession`, and
 * rows saved before venues were shared have their own copy of the venue
 * instead of a `venueId`.
 */
export const storedCourseFieldsValidator = courseFieldsValidator
  .omit("spotsPerSession", "venueId")
  .extend({
    /**
     * @todo Rows written before this field existed lack it, and reads treat
     * that as `null` (no limit). Backfill `null` into those rows, then replace
     * this with `spotsPerSessionValidator`.
     */
    spotsPerSession: v.optional(spotsPerSessionValidator),
    /**
     * The venue's own copy, as rows saved before venues were shared have it.
     *
     * @todo Nothing writes it; `migrations.linkCourseVenues` moves it
     * into a `venues` row and removes it. Drop it once every deployment has
     * run that migration.
     */
    venue: v.optional(courseVenueValidator),
    /**
     * @todo Rows saved before venues were shared lack it until
     * `migrations.linkCourseVenues` has run (`configure:vercel`, right after
     * the deploy), and reads take the default venue meanwhile. Make it
     * required once every deployment has run it.
     */
    venueId: v.optional(v.id("venues")),
  });
