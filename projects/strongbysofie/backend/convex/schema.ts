import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  bookingFieldsValidator,
  sellerPaymentValidator,
  storedSellerValidator,
} from "./bookingValidators";
import { storedCourseFieldsValidator } from "./courseValidators";
import { supportedLocaleValidator } from "./i18n";

export default defineSchema({
  // One participant's place on a course (`bookings.ts`). Never deleted: a
  // cancelled booking keeps its row. The personnummer is stored sealed.
  bookings: defineTable(bookingFieldsValidator)
    .index("by_reference", ["reference"])
    .index("by_accessTokenHash", ["accessTokenHash"])
    .index("by_courseId_and_status", ["courseId", "status"])
    .index("by_participant_email_and_createdAt", ["participant.email", "createdAt"]),

  // Courses Sofie runs, edited by admins (`courses.ts`). The public site
  // reads them through `courses.listPublic` / `courses.getPublicBySlug`
  // (`PublicCourse` in `src/courses.ts`).
  courses: defineTable(
    storedCourseFieldsValidator.extend({
      // Soft delete: removed courses keep their row (bookings point at
      // them) and drop out of every list.
      deletedAt: v.union(v.number(), v.null()),
      updatedAt: v.number(),
    }),
  )
    .index("by_slug", ["slug"])
    .index("by_deletedAt_and_startDate", ["deletedAt", "startDate"]),

  // The receipt number series: one row per year, made by the first receipt of
  // that year. `bookings.markPaid` takes `next` and bumps it in the mutation
  // that marks a booking paid, so the series has no gaps and no number is
  // used twice.
  receiptCounters: defineTable({
    next: v.number(),
    year: v.number(),
  }).index("by_year", ["year"]),

  // At most one row (`settings.ts`): what Sofie sets up once at `/admin`.
  // The seller details every receipt prints live here rather than in the
  // repo, with the organisation number sealed.
  settings: defineTable({
    /**
     * Where participants pay (bankgiro, Swish) and how soon.
     *
     * @todo Rows saved before payment details existed lack it, and reads
     * treat that as `NO_PAYMENT_DETAILS` (`src/payment.ts`). Backfill it into
     * those rows, then make it required.
     */
    payment: v.optional(sellerPaymentValidator),
    seller: storedSellerValidator,
    updatedAt: v.number(),
  }),

  // One row per Better Auth user, created on first sign-up / sign-in
  // (`profileBootstrap.ts`). Better Auth's own tables live in its component.
  userProfiles: defineTable({
    // Set by hand in the Convex dashboard; see the backend README.
    isAdmin: v.boolean(),
    locale: supportedLocaleValidator,
    timeZone: v.string(), // IANA zone, e.g. Europe/Stockholm
    tokenIdentifier: v.string(), // Stable Convex auth identity
    userId: v.string(), // Better Auth user ID
  })
    .index("by_userId", ["userId"])
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_isAdmin", ["isAdmin"]),
});
