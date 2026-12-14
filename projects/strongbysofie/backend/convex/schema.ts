import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { courseFieldsValidator } from "./courseValidators";
import { supportedLocaleValidator } from "./i18n";

export default defineSchema({
  // Courses Sofie runs, edited by admins (`courses.ts`). The public site
  // reads them through `courses.listPublic` (`PublicCourse` in
  // `src/courses.ts`). Bookings arrive with the Swish integration.
  courses: defineTable(
    courseFieldsValidator.extend({
      // Soft delete: removed courses keep their row (bookings will point at
      // them) and drop out of every list.
      deletedAt: v.union(v.number(), v.null()),
      updatedAt: v.number(),
    }),
  )
    .index("by_slug", ["slug"])
    .index("by_deletedAt_and_startDate", ["deletedAt", "startDate"]),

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
    .index("by_tokenIdentifier", ["tokenIdentifier"]),
});
