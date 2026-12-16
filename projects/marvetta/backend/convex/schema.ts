import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { supportedLocaleValidator } from "./i18n";
import { waitlistRoleValidator } from "./waitlist";
import {
  accentValidator,
  bookingStateValidator,
  bookingStatusValidator,
  cancelledByValidator,
  contactValidator,
  currencyValidator,
  demoSeedKeyValidator,
  faqEntryValidator,
  highlightValidator,
  levelValidator,
  localizedTextValidator,
  locationValidator,
  offeringKindValidator,
  offeringStatusValidator,
  orderStatusValidator,
  paymentMethodValidator,
  sessionStatusValidator,
  testimonialValidator,
  themeValidator,
  waitlistStatusValidator,
  weeklyRuleValidator,
} from "./validators";

/**
 * Marvetta is multi-tenant: a studio is the tenant. Every tenant table has
 * `studioId`, and its indexes start with it, so one studio's rows are always
 * one index range (export, deletion, `studioAccess.ts`'s row checks). The
 * few global indexes are lookups by a public key: a handle, a placeholder id,
 * a booking link token, or a coach's user id.
 *
 * Instants are UTC milliseconds. Money is integer minor units (öre for SEK,
 * pence for GBP) next to the studio's `currency`.
 */
export default defineSchema({
  // One row per Better Auth user, created on first sign-up / sign-in
  // (`profileBootstrap.ts`). Better Auth's own tables live in its component.
  userProfiles: defineTable({
    locale: supportedLocaleValidator,
    timeZone: v.string(), // IANA zone, e.g. Europe/Stockholm
    tokenIdentifier: v.string(), // Stable Convex auth identity
    userId: v.string(), // Better Auth user ID
  })
    .index("by_userId", ["userId"])
    .index("by_tokenIdentifier", ["tokenIdentifier"]),

  // The coming-soon page's waitlist (`waitlist.ts`): one row per email.
  waitlist: defineTable({
    city: v.string(), // Free text; where to launch first
    createdAt: v.number(),
    email: v.string(), // Trimmed and lowercased
    joinCount: v.number(), // How many times this email has joined
    locale: supportedLocaleValidator, // The page's language when they last joined
    role: waitlistRoleValidator,
    updatedAt: v.number(),
  }).index("by_email", ["email"]),
  // The tenant. Settings the coach edits; the page's longer content is in
  // `studioPages`.
  studios: defineTable({
    about: localizedTextValidator,
    accent: accentValidator,
    bookingState: bookingStateValidator,
    cancellationWindowHours: v.number(),
    contact: contactValidator,
    createdAt: v.number(),
    currency: currencyValidator,
    defaultLocale: supportedLocaleValidator,
    /**
     * The languages the coach writes the page in (one or both), with
     * `defaultLocale` among them. Text in a language turned off stays stored,
     * hidden, so turning it back on restores it.
     */
    languages: v.array(supportedLocaleValidator),
    /** Platform fee in basis points (100 = 1 %); 0 for the first coach. */
    feeBasisPoints: v.number(),
    /** The claimed name (`marvetta.com/{handle}`), or null until claimed. */
    handle: v.union(v.string(), v.null()),
    /**
     * A demo studio, seeded by us (the public demo, and on previews and
     * locally the test coaches' studios): anyone can book it, the nightly
     * reset (`demoReset.ts`) wipes visitors' bookings and re-seeds it, its
     * page lets visitors try any theme, and it never sends email or takes a
     * real payment (`demoGuards.ts`). Real studios are made with false, and
     * the seeds refuse to touch them.
     */
    isDemo: v.boolean(),
    /**
     * Retired: folded into `isDemo`, and nothing reads or writes it.
     * `migrations:foldStudioIsShowcase` moves it into `isDemo` and removes it
     * from every row.
     * @todo Drop the field once that migration has finished on production.
     */
    isShowcase: v.optional(v.boolean()),
    /**
     * Open to the public while marvetta.com is still gated: its pages skip
     * the launch gate (`web/src/lib/launch-gate.ts`). Off until the coach
     * (or we) switch it on.
     */
    live: v.boolean(),
    location: v.union(locationValidator, v.null()),
    name: v.string(),
    /** `c-` + 6 characters, made with the studio and never reused. */
    placeholderId: v.string(),
    tagline: localizedTextValidator,
    theme: themeValidator,
    timeZone: v.string(),
  })
    .index("by_placeholderId", ["placeholderId"])
    .index("by_isDemo", ["isDemo"]),

  // Which seed a demo studio (`studios.isDemo`) is made from, and when the
  // nightly reset (`demoReset.ts`) last seeded it: everything created after
  // `seededAt` is a visitor's. One row per demo studio.
  demoSeeds: defineTable({
    /** When the last full seed ran (every seeded row is older); null while one runs. */
    seed: demoSeedKeyValidator,
    seededAt: v.union(v.number(), v.null()),
    studioId: v.id("studios"),
  }).index("by_studioId", ["studioId"]),

  // The studio page's rich content: one row per studio. The lists are short
  // and edited as a whole, so they live in the row.
  studioPages: defineTable({
    bio: localizedTextValidator,
    faq: v.array(faqEntryValidator),
    highlights: v.array(highlightValidator),
    studioId: v.id("studios"),
    testimonials: v.array(testimonialValidator),
    updatedAt: v.number(),
  }).index("by_studioId", ["studioId"]),

  // Every handle a studio has had. The current one serves the page; older
  // ones redirect to it and stay reserved for the studio.
  studioHandles: defineTable({
    createdAt: v.number(),
    handle: v.string(),
    isCurrent: v.boolean(),
    studioId: v.id("studios"),
  })
    .index("by_handle", ["handle"])
    .index("by_studioId", ["studioId"]),

  studioMembers: defineTable({
    createdAt: v.number(),
    role: v.literal("owner"),
    studioId: v.id("studios"),
    /** Better Auth user id (`userProfiles.userId`). */
    userId: v.string(),
  })
    .index("by_studioId_and_userId", ["studioId", "userId"])
    .index("by_userId", ["userId"]),

  // Something to book: a weekly drop-in class, a course of dated sessions
  // sold as one, or a personal-training session type.
  offerings: defineTable({
    capacity: v.number(),
    createdAt: v.number(),
    description: localizedTextValidator,
    durationMinutes: v.number(),
    kind: offeringKindValidator,
    level: levelValidator,
    /** Per session for classes and PT, for the whole course for courses. */
    priceOre: v.number(),
    /** Weekly classes: the last local date sessions were generated for. */
    scheduledThrough: v.union(v.string(), v.null()),
    status: offeringStatusValidator,
    studioId: v.id("studios"),
    summary: localizedTextValidator,
    tags: v.array(v.string()),
    title: localizedTextValidator,
    /** Classes only: when it recurs. */
    weekly: v.union(weeklyRuleValidator, v.null()),
  }).index("by_studioId_and_status", ["studioId", "status"]),

  // One dated occurrence. The zone and local date are snapshots, so moving
  // the studio's zone never moves a session already sold.
  sessions: defineTable({
    bookedCount: v.number(),
    cancelledAt: v.union(v.number(), v.null()),
    cancelReason: v.union(v.string(), v.null()),
    capacity: v.number(),
    endsAt: v.number(),
    /** Bumped on every change a calendar must pick up (`SEQUENCE`). */
    icsSequence: v.number(),
    kind: offeringKindValidator,
    /** `YYYY-MM-DD` in `timeZone`: "what's on today" without zone maths. */
    localDate: v.string(),
    /** Null: the studio's own location. */
    location: v.union(locationValidator, v.null()),
    offeringId: v.id("offerings"),
    startsAt: v.number(),
    status: sessionStatusValidator,
    studioId: v.id("studios"),
    timeZone: v.string(),
    /** Waiting entries for this session (not for a whole course). */
    waitlistCount: v.number(),
  })
    .index("by_studioId_and_startsAt", ["studioId", "startsAt"])
    .index("by_studioId_and_offeringId_and_startsAt", ["studioId", "offeringId", "startsAt"]),

  // A person, once per studio: the studio's own consent, notes and totals.
  customers: defineTable({
    /** Seat-taking bookings (not cancelled), kept by `refreshCustomerTotals`. */
    bookingCount: v.number(),
    createdAt: v.number(),
    /** Lowercased; one customer per email per studio. */
    email: v.string(),
    /** Start of the latest attended session. */
    lastVisitAt: v.union(v.number(), v.null()),
    /** Paid minus refunded, over every order. */
    lifetimeValueOre: v.number(),
    locale: supportedLocaleValidator,
    marketingConsentAt: v.union(v.number(), v.null()),
    name: v.string(),
    notes: v.string(),
    studioId: v.id("studios"),
    /** A Better Auth user once the client has signed in (later milestone). */
    userId: v.union(v.string(), v.null()),
  })
    .index("by_studioId_and_email", ["studioId", "email"])
    .index("by_studioId_and_name", ["studioId", "name"])
    .index("by_studioId_and_createdAt", ["studioId", "createdAt"]),

  // One purchase: a drop-in or PT session, or a whole course.
  orders: defineTable({
    /** The bearer token in the client's booking link (cancel, calendar). */
    accessToken: v.string(),
    cancelledAt: v.union(v.number(), v.null()),
    createdAt: v.number(),
    currency: currencyValidator,
    customerId: v.id("customers"),
    offeringId: v.id("offerings"),
    paidAt: v.union(v.number(), v.null()),
    paymentMethod: paymentMethodValidator,
    platformFeeOre: v.number(),
    refundedOre: v.number(),
    status: orderStatusValidator,
    studioId: v.id("studios"),
    totalOre: v.number(),
  })
    .index("by_accessToken", ["accessToken"])
    .index("by_studioId_and_customerId", ["studioId", "customerId"])
    .index("by_studioId_and_paidAt", ["studioId", "paidAt"])
    .index("by_studioId_and_createdAt", ["studioId", "createdAt"]),

  // One seat in one session. A course order has one per session.
  bookings: defineTable({
    cancelledAt: v.union(v.number(), v.null()),
    cancelledBy: cancelledByValidator,
    createdAt: v.number(),
    customerId: v.id("customers"),
    offeringId: v.id("offerings"),
    orderId: v.id("orders"),
    /** This seat's share of the order, for refunds. */
    priceOre: v.number(),
    sessionId: v.id("sessions"),
    /** The session's start, copied for history and stats ranges. */
    startsAt: v.number(),
    status: bookingStatusValidator,
    studioId: v.id("studios"),
  })
    .index("by_studioId_and_sessionId", ["studioId", "sessionId"])
    .index("by_studioId_and_orderId", ["studioId", "orderId"])
    .index("by_studioId_and_customerId_and_startsAt", ["studioId", "customerId", "startsAt"])
    .index("by_studioId_and_startsAt", ["studioId", "startsAt"]),

  // A queue for a full session, or (`sessionId` null) a full course.
  waitlistEntries: defineTable({
    createdAt: v.number(),
    customerId: v.id("customers"),
    offeringId: v.id("offerings"),
    /** 1-based place in the queue when joining. */
    position: v.number(),
    sessionId: v.union(v.id("sessions"), v.null()),
    status: waitlistStatusValidator,
    studioId: v.id("studios"),
  })
    .index("by_studioId_and_offeringId_and_sessionId_and_position", [
      "studioId",
      "offeringId",
      "sessionId",
      "position",
    ])
    .index("by_studioId_and_customerId", ["studioId", "customerId"])
    .index("by_studioId_and_createdAt", ["studioId", "createdAt"]),
});
