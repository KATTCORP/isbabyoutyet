import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  bookingFieldsValidator,
  sellerPaymentValidator,
  storedSellerValidator,
} from "./bookingValidators";
import { storedCourseFieldsValidator } from "./courseValidators";
import {
  bookingEmailContentFieldsValidator,
  bookingEmailFieldsValidator,
  parkedWebhookEventFieldsValidator,
} from "./bookingEmailValidators";
import { supportedLocaleValidator } from "./i18n";
import { mcpCallOutcomeValidator, mcpToolNameValidator } from "./mcpValidators";

export default defineSchema({
  // Each email a booking sends (confirmation, admin notifications, receipt)
  // and where it stands: its `state` is the `bookingEmail` machine's
  // (`bookingEmailMachine.ts`), moved by each attempt, by its own timers
  // while it is retried, then by Resend's webhook events
  // (`emailDeliveries.ts`). Resend's id is in the states that have one, and
  // indexed there, so an event finds its email. The three timers' deadlines
  // are indexed for the library's timers' loop. Never the message itself.
  // Each accepted attempt is also in the Resend component's own tables
  // (`resendComponent.ts`).
  bookingEmails: defineTable(bookingEmailFieldsValidator)
    .index("by_bookingId_and_kind", ["bookingId", "kind"])
    .index("by_state_resendId", ["state.resendId"])
    .index("by_state_kind_and_handledAt", ["state.kind", "state.handledAt"])
    .index("by_state_kind_and_staleAt", ["state.kind", "state.staleAt"])
    .index("by_state_kind_and_nextAt", ["state.kind", "state.nextAt"])
    .index("by_state_kind_and_quietAt", ["state.kind", "state.quietAt"]),

  // What a booking email's first attempt wrote, sealed, so its retries send the same
  // (`bookingEmailContentFieldsValidator`). Pruned after Resend's idempotency window.
  bookingEmailContents: defineTable(bookingEmailContentFieldsValidator).index("by_emailId", [
    "emailId",
  ]),

  // Webhook events about a Resend id no booking email has yet, replayed when one records it
  // (`parkedWebhookEventFieldsValidator`). Pruned after 48 hours.
  parkedWebhookEvents: defineTable(parkedWebhookEventFieldsValidator).index("by_resendId", [
    "resendId",
  ]),

  // One participant's place on a course (`bookings.ts`). Never deleted: a
  // cancelled booking keeps its row. The personnummer is stored sealed.
  bookings: defineTable(bookingFieldsValidator)
    .index("by_reference", ["reference"])
    .index("by_accessTokenHash", ["accessTokenHash"])
    .index("by_courseId_and_state_kind", ["courseId", "state.kind"])
    .index("by_adminNoticeState_kind_and_notifyBy", [
      "adminNoticeState.kind",
      "adminNoticeState.notifyBy",
    ])
    .index("by_participant_email_and_createdAt", ["participant.email", "createdAt"]),

  // One row per admin who turned off the email about each new booking
  // (`admins.setNotifications`, at `/admin/settings`). No row means on: every
  // admin gets them until they say otherwise.
  bookingNotificationOptOuts: defineTable({
    profileId: v.id("userProfiles"),
  }).index("by_profileId", ["profileId"]),

  // One row per admin who made one (`calendarFeed.ts`): the token in the
  // address of their own calendar of every class,
  // `/calendar/admin/<token>.ics`. Kept as it is (the admin is shown the
  // address); replaced when they ask for a new one. Answers nothing once
  // the profile is an admin's no longer.
  calendarFeeds: defineTable({
    createdAt: v.number(),
    profileId: v.id("userProfiles"),
    token: v.string(),
  })
    .index("by_profileId", ["profileId"])
    .index("by_token", ["token"]),

  // When a calendar app first fetched the feed at a token (`calendarFeed.markVisited`):
  // at most one row per token, written once. A new token has none, so
  // `/admin` asks its admin to add the new address to their calendar.
  calendarFeedVisits: defineTable({
    token: v.string(),
    visitedAt: v.number(),
  }).index("by_token", ["token"]),

  // Tags to drop from the web app's CDN (`cdnPurge.ts`): one row per tag
  // until the web app has purged it twice at its latest version.
  cdnPurgeTags: defineTable({
    // Purges the web app has confirmed at `version`.
    acks: v.number(),
    // When it was last asked for; given up on 25 hours later.
    requestedAt: v.number(),
    tag: v.string(),
    // Bumped by every request, so a purge sent before a write doesn't count.
    version: v.number(),
  }).index("by_tag", ["tag"]),

  // At most one row (`cdnPurge.ts`): the next scheduled flush of
  // `cdnPurgeTags`, so a burst of writes shares one.
  cdnPurgeFlush: defineTable({
    at: v.number(),
    scheduledId: v.id("_scheduled_functions"),
  }),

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

  // The addresses a course had before its current slug (`courseSlugs.ts`),
  // so old links (`/book/<old>`, calendar links in emails) still find it and
  // the web app redirects them to the current one. A slug here stays its
  // course's own while the course is live; a deleted course releases them.
  courseSlugHistory: defineTable({
    courseId: v.id("courses"),
    createdAt: v.number(),
    slug: v.string(),
  })
    .index("by_slug", ["slug"])
    .index("by_courseId", ["courseId"]),

  // Every call an AI agent made to a tool of the admin MCP server
  // (`mcp.ts`), shown at `/admin/advanced/api-keys` as "Senaste API-anrop". Never
  // the token, never a course's contents: which token, which tool, which
  // courses and how it ended. Kept 90 days (`crons.ts`).
  mcpAuditLog: defineTable({
    courseIds: v.array(v.id("courses")),
    outcome: mcpCallOutcomeValidator,
    // Problem codes when it didn't go through, e.g. `SESSION_TIME_INVALID`.
    problems: v.array(v.string()),
    profileId: v.id("userProfiles"),
    tokenId: v.id("mcpTokens"),
    tool: mcpToolNameValidator,
  })
    .index("by_profileId", ["profileId"])
    .index("by_tokenId", ["tokenId"]),

  // Admins' personal access tokens for the MCP server (`mcpTokens.ts`).
  // Only the token's SHA-256 hash is stored, and it is only ever looked up
  // by it; `prefix` is the start of the token, to recognise it by.
  mcpTokens: defineTable({
    createdAt: v.number(),
    // `null` never expires.
    expiresAt: v.union(v.number(), v.null()),
    lastUsedAt: v.union(v.number(), v.null()),
    name: v.string(),
    prefix: v.string(),
    profileId: v.id("userProfiles"),
    // Calls in the current rate-limit window, and when it began (ms).
    rateWindowCalls: v.number(),
    rateWindowStartedAt: v.number(),
    revokedAt: v.union(v.number(), v.null()),
    tokenHash: v.string(),
  })
    .index("by_tokenHash", ["tokenHash"])
    .index("by_profileId", ["profileId"]),

  // The receipt number series: one row per year, made by the first receipt of
  // that year or by an admin saying where her own numbering got to
  // (`settings.setNextReceiptNumber`). `bookings.markPaid` takes `next` and
  // bumps it in the mutation that marks a booking paid, so the site never
  // uses a number twice; an admin may move `next` up, but never back to or
  // below `issuedUpTo`.
  receiptCounters: defineTable({
    /**
     * The highest sequence the site itself has issued this year, `0` for
     * none.
     *
     * @todo Rows made before admins could move the series lack it, and reads
     * take `next - 1` (every number below `next` was the site's then).
     * Backfill it, then make it required.
     */
    issuedUpTo: v.optional(v.number()),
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
