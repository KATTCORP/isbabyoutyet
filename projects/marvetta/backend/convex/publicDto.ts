/**
 * What the public studio pages may see, as validators (the functions'
 * `returns`) and the builders that fill them. Bilingual content is returned
 * whole; the web picks the locale and falls back when one side is empty.
 * Nothing here exposes customers, money totals, fees or drafts.
 */
import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { sessionAvailability, spotsLeft } from "../src/bookingRules";
import { currentTheme } from "../src/studioOptions";
import { supportedLocaleValidator } from "./i18n";
import { studioSlug } from "./studioHandles";
import {
  accentValidator,
  contactValidator,
  currencyValidator,
  faqEntryValidator,
  highlightValidator,
  levelValidator,
  localizedTextValidator,
  locationValidator,
  offeringKindValidator,
  testimonialValidator,
  themeValidator,
  weeklyRuleValidator,
} from "./validators";

export const publicBookingStateValidator = v.union(v.literal("open"), v.literal("paused"));

export const publicStudioValidator = v.object({
  _id: v.id("studios"),
  about: localizedTextValidator,
  accent: accentValidator,
  booking: publicBookingStateValidator,
  cancellationWindowHours: v.number(),
  contact: contactValidator,
  currency: currencyValidator,
  defaultLocale: supportedLocaleValidator,
  /**
   * A demo studio (`studios.isDemo`): bookable, but wiped every night and
   * without emails, which its pages say; and they take `?theme=` and
   * `?accent=` and show a theme switcher, to try every look. Never true for
   * a coach's own studio.
   */
  demo: v.boolean(),
  handle: v.union(v.string(), v.null()),
  /** The page's languages; the page shows a language switch only with both. */
  languages: v.array(supportedLocaleValidator),
  location: v.union(locationValidator, v.null()),
  name: v.string(),
  placeholderId: v.string(),
  /** The address the page lives at: the handle, or the placeholder id. */
  slug: v.string(),
  tagline: localizedTextValidator,
  theme: themeValidator,
  timeZone: v.string(),
});
export type PublicStudio = Infer<typeof publicStudioValidator>;

export function toPublicStudio(studio: Doc<"studios">): PublicStudio {
  return {
    _id: studio._id,
    about: studio.about,
    accent: studio.accent,
    booking: studio.bookingState,
    cancellationWindowHours: studio.cancellationWindowHours,
    contact: studio.contact,
    currency: studio.currency,
    defaultLocale: studio.defaultLocale,
    demo: studio.isDemo,
    handle: studio.handle,
    languages: studio.languages,
    location: studio.location,
    name: studio.name,
    placeholderId: studio.placeholderId,
    slug: studioSlug(studio),
    tagline: studio.tagline,
    theme: currentTheme(studio.theme),
    timeZone: studio.timeZone,
  };
}

export const publicPageContentValidator = v.object({
  bio: localizedTextValidator,
  faq: v.array(faqEntryValidator),
  highlights: v.array(highlightValidator),
  testimonials: v.array(testimonialValidator),
});
export type PublicPageContent = Infer<typeof publicPageContentValidator>;

export function toPublicPageContent(page: Doc<"studioPages"> | null): PublicPageContent {
  if (!page) {
    return { bio: { en: "", sv: "" }, faq: [], highlights: [], testimonials: [] };
  }
  return {
    bio: page.bio,
    faq: page.faq,
    highlights: page.highlights,
    testimonials: page.testimonials,
  };
}

/** A course's dates, for "8 Wednesdays from 14 January". */
export const courseDatesValidator = v.object({
  firstStartsAt: v.number(),
  lastStartsAt: v.number(),
  sessionCount: v.number(),
});
export type CourseDates = Infer<typeof courseDatesValidator>;

export const publicOfferingValidator = v.object({
  _id: v.id("offerings"),
  capacity: v.number(),
  /** Courses only. */
  course: v.union(courseDatesValidator, v.null()),
  description: localizedTextValidator,
  durationMinutes: v.number(),
  kind: offeringKindValidator,
  level: levelValidator,
  /** Per session; for a course, the whole course. */
  priceOre: v.number(),
  summary: localizedTextValidator,
  tags: v.array(v.string()),
  title: localizedTextValidator,
  /** Classes only: "Tuesdays 18:30". */
  weekly: v.union(weeklyRuleValidator, v.null()),
});
export type PublicOffering = Infer<typeof publicOfferingValidator>;

export function toPublicOffering(opts: {
  course: CourseDates | null;
  offering: Doc<"offerings">;
}): PublicOffering {
  const offering = opts.offering;
  return {
    _id: offering._id,
    capacity: offering.capacity,
    course: opts.course,
    description: offering.description,
    durationMinutes: offering.durationMinutes,
    kind: offering.kind,
    level: offering.level,
    priceOre: offering.priceOre,
    summary: offering.summary,
    tags: offering.tags,
    title: offering.title,
    weekly: offering.weekly,
  };
}

export const availabilityValidator = v.union(
  v.literal("open"),
  v.literal("full"),
  v.literal("cancelled"),
  v.literal("started"),
);

export const publicSessionValidator = v.object({
  _id: v.id("sessions"),
  availability: availabilityValidator,
  /** Shown on a cancelled session ("Elin is ill"). */
  cancelReason: v.union(v.string(), v.null()),
  capacity: v.number(),
  endsAt: v.number(),
  kind: offeringKindValidator,
  localDate: v.string(),
  /** Null: at the studio's own location. */
  location: v.union(locationValidator, v.null()),
  offeringId: v.id("offerings"),
  priceOre: v.number(),
  spotsLeft: v.number(),
  startsAt: v.number(),
  timeZone: v.string(),
  title: localizedTextValidator,
  /**
   * Whether "Join the waiting list" applies: a full drop-in or PT session
   * that hasn't started. A full course queues on the course instead.
   */
  waitlistCount: v.number(),
  waitlistOpen: v.boolean(),
});
export type PublicSession = Infer<typeof publicSessionValidator>;

export function toPublicSession(opts: {
  now: number;
  offering: Doc<"offerings">;
  session: Doc<"sessions">;
}): PublicSession {
  const session = opts.session;
  const availability = sessionAvailability({ ...session, now: opts.now });
  return {
    _id: session._id,
    availability,
    cancelReason: session.cancelReason,
    capacity: session.capacity,
    endsAt: session.endsAt,
    kind: session.kind,
    localDate: session.localDate,
    location: session.location,
    offeringId: session.offeringId,
    priceOre: opts.offering.priceOre,
    spotsLeft: spotsLeft(session),
    startsAt: session.startsAt,
    timeZone: session.timeZone,
    title: opts.offering.title,
    waitlistCount: session.waitlistCount,
    waitlistOpen: availability === "full" && session.kind !== "course",
  };
}

export const studioPageValidator = v.object({
  kind: v.literal("studio"),
  offerings: v.array(publicOfferingValidator),
  page: publicPageContentValidator,
  studio: publicStudioValidator,
});
export type StudioPage = Infer<typeof studioPageValidator>;

/** Where a course stands for a new client. */
export const courseBookingValidator = v.object({
  /** `started`: enrolment closed with the first session. */
  availability: availabilityValidator,
  spotsLeft: v.number(),
  /** People queueing for the whole course. */
  waitlistCount: v.number(),
  waitlistOpen: v.boolean(),
});
export type CourseBooking = Infer<typeof courseBookingValidator>;
