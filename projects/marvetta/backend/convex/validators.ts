import { v } from "convex/values";
import type { Infer } from "convex/values";
import { supportedLocaleValidator } from "./i18n";
import {
  ACCENT_KEYS,
  CURRENCIES,
  LEGACY_THEME_KEYS,
  OFFERING_LEVELS,
  THEME_KEYS,
} from "../src/studioOptions";
import { DEMO_SEED_KEYS } from "../src/seedStudios/keys";

/**
 * A union of string literals from a closed list. Generic over the element
 * (not the array), so each `v.literal` keeps its literal type and the
 * union's type is `"sunrise" | "chalkboard" | …`, not `string`.
 */
function literals<const Literal extends string>(values: ReadonlyArray<Literal>) {
  const [first, second, ...rest] = values.map((value) => v.literal(value));
  // Every list here has at least two entries.
  return v.union(first!, second!, ...rest);
}

/** Coach-written text in both languages; `""` means not written yet (the web falls back). */
export const localizedTextValidator = v.object({ en: v.string(), sv: v.string() });
export type LocalizedText = Infer<typeof localizedTextValidator>;

export const themeValidator = literals(THEME_KEYS);
/**
 * `studios.theme` as stored: a current key, or a key from before the bold
 * themes on a row the migration hasn't reached yet.
 *
 * @todo Narrow to {@link themeValidator} once
 * `migrations:renameLegacyStudioThemes` has finished on production.
 */
export const storedThemeValidator = v.union(themeValidator, literals(LEGACY_THEME_KEYS));
export const accentValidator = literals(ACCENT_KEYS);
/** Which seed a demo studio is made from (`demoSeeds.seed`). */
export const demoSeedKeyValidator = literals(DEMO_SEED_KEYS);
export const currencyValidator = literals(CURRENCIES);
export const levelValidator = literals(OFFERING_LEVELS);

export const locationValidator = v.object({
  city: v.string(),
  /** "How to find us": door code, floor, nearest station. */
  directions: localizedTextValidator,
  postcode: v.string(),
  street: v.string(),
  venueName: v.string(),
});
export type StudioLocation = Infer<typeof locationValidator>;

export const contactValidator = v.object({
  email: v.union(v.string(), v.null()),
  /** Without the `@`. */
  instagram: v.union(v.string(), v.null()),
  phone: v.union(v.string(), v.null()),
});
export type StudioContact = Infer<typeof contactValidator>;

/** `open`: clients can book. `paused`: the page stays up with "Booking paused". */
export const bookingStateValidator = v.union(v.literal("open"), v.literal("paused"));

export const offeringKindValidator = v.union(
  v.literal("class"),
  v.literal("course"),
  v.literal("pt"),
);
export type OfferingKind = Infer<typeof offeringKindValidator>;

export const offeringStatusValidator = v.union(
  v.literal("draft"),
  v.literal("published"),
  v.literal("archived"),
);

/** A drop-in class's recurrence, on the studio's clock. */
export const weeklyRuleValidator = v.object({
  /** `HH:mm` */
  startLocal: v.string(),
  timeZone: v.string(),
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  weekday: v.number(),
});
export type WeeklyRuleFields = Infer<typeof weeklyRuleValidator>;

export const sessionStatusValidator = v.union(v.literal("scheduled"), v.literal("cancelled"));

export const orderStatusValidator = v.union(
  v.literal("pending"),
  v.literal("paid"),
  v.literal("refunded"),
  v.literal("partiallyRefunded"),
  v.literal("cancelled"),
);

/** `on_site`: pay at the studio (live booking until Stripe arrives). */
export const paymentMethodValidator = v.union(
  v.literal("card"),
  v.literal("swish"),
  v.literal("on_site"),
);

export const bookingStatusValidator = v.union(
  v.literal("held"),
  v.literal("confirmed"),
  v.literal("cancelled"),
  v.literal("attended"),
  v.literal("noShow"),
);
export type BookingStatus = Infer<typeof bookingStatusValidator>;

export const cancelledByValidator = v.union(v.literal("client"), v.literal("coach"), v.null());

export const waitlistStatusValidator = v.union(
  v.literal("waiting"),
  v.literal("offered"),
  v.literal("promoted"),
  v.literal("expired"),
);

export const highlightValidator = v.object({
  body: localizedTextValidator,
  title: localizedTextValidator,
});

export const faqEntryValidator = v.object({
  answer: localizedTextValidator,
  question: localizedTextValidator,
});

export const testimonialValidator = v.object({
  /** "Mammaträning, spring 2026" */
  context: localizedTextValidator,
  name: v.string(),
  quote: localizedTextValidator,
});

/** The studio page's rich content, apart from the settings on `studios`. */
export const studioPageContentValidator = v.object({
  bio: localizedTextValidator,
  /** In display order. */
  faq: v.array(faqEntryValidator),
  /** "What to expect", in display order. */
  highlights: v.array(highlightValidator),
  /** In display order. */
  testimonials: v.array(testimonialValidator),
});
export type StudioPageContent = Infer<typeof studioPageContentValidator>;

/** A client's details from the booking form. */
export const bookingCustomerValidator = v.object({
  email: v.string(),
  locale: supportedLocaleValidator,
  marketingConsent: v.boolean(),
  name: v.string(),
});
export type BookingCustomer = Infer<typeof bookingCustomerValidator>;

export const refundChoiceValidator = v.union(
  v.object({ kind: v.literal("full") }),
  v.object({ amountOre: v.number(), kind: v.literal("partial") }),
  v.object({ kind: v.literal("none") }),
);
