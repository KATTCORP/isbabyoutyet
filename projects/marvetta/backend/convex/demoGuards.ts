/**
 * The rule for demo studios (`studios.isDemo`): they never send email and
 * never take a real payment. Anyone can book them with any address, and
 * every booking is wiped at night (`demoReset.ts`), so a confirmation email
 * would be mail to a stranger and a charge would be real money for a fake
 * class.
 *
 * Public booking asks {@link bookingEffectsFor} how to take payment and
 * whom to tell, and does only that. Demo studios get
 * {@link DEMO_BOOKING_EFFECTS}, which pay at the studio and tell no one,
 * whatever live studios do. When Stripe Checkout or confirmation emails
 * arrive, they go into {@link LIVE_BOOKING_EFFECTS} only; anything else that
 * mails a client or moves money checks {@link isDemoStudio} first.
 */
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import type { Payment } from "./bookingFlows";

/** Whether a studio is one of ours to show off: bookable by anyone, reset nightly. */
export function isDemoStudio(studio: Pick<Doc<"studios">, "isDemo">): boolean {
  return studio.isDemo;
}

/** What just happened to a client's booking, for the email that will tell them. */
export type BookingEvent =
  | { kind: "booked"; orderId: Id<"orders"> }
  | { kind: "cancelled"; orderId: Id<"orders"> }
  | { entryId: Id<"waitlistEntries">; kind: "waitlisted" };

export type BookingEffects = {
  readonly kind: "demo" | "live";
  /** Tells the client what happened (the confirmation email, once there is one). */
  notifyClient: (ctx: MutationCtx, event: BookingEvent) => Promise<void>;
  /** How a public booking is paid. */
  readonly payment: Payment;
};

/** Paid at the studio: the only way to pay until Stripe arrives. */
const PAY_AT_STUDIO: Payment = { method: "on_site", paidAt: null };

/** Demo studios: nothing is charged and nobody is mailed, ever. */
export const DEMO_BOOKING_EFFECTS: BookingEffects = Object.freeze({
  kind: "demo",
  notifyClient: async () => {},
  payment: PAY_AT_STUDIO,
});

/** Real studios. No booking emails yet; Stripe Checkout and the confirmation email go here. */
export const LIVE_BOOKING_EFFECTS: BookingEffects = Object.freeze({
  kind: "live",
  notifyClient: async () => {},
  payment: PAY_AT_STUDIO,
});

export function bookingEffectsFor(studio: Pick<Doc<"studios">, "isDemo">): BookingEffects {
  return isDemoStudio(studio) ? DEMO_BOOKING_EFFECTS : LIVE_BOOKING_EFFECTS;
}

/**
 * Most bookings one email may make at a demo studio between two resets:
 * enough to try every flow, too few to fill the schedule.
 */
export const DEMO_BOOKINGS_PER_EMAIL = 5;
