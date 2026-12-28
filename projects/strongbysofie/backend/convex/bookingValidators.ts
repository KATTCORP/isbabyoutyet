import { v } from "convex/values";
import type { Infer } from "convex/values";
import {
  courseKindValidator,
  localizedValidator,
  sellerVatValidator,
  weekdayValidator,
} from "./courseValidators";
import { supportedLocaleValidator } from "./i18n";

/** `BookingStatus` (`src/bookings.ts`). */
export const bookingStatusValidator = v.union(
  v.literal("booked"),
  v.literal("paid"),
  v.literal("free"),
  v.literal("cancelled"),
);

/** `PaymentMethod`. */
export const paymentMethodValidator = v.union(
  v.literal("bankgiro"),
  v.literal("swish"),
  v.literal("other"),
);

/**
 * The postal address the booking form asked for when Sofie invoiced each
 * participant. Nothing asks for it now; see `participantInputValidator`
 * and `storedParticipantValidator`.
 */
export const postalAddressValidator = v.object({
  city: v.string(),
  postalCode: v.string(),
  street: v.string(),
});

/** `BookingParticipant` as the booking form sends it. */
export const participantInputValidator = v.object({
  /**
   * What a page loaded before the form stopped asking for an address still
   * sends. Taken so its booking goes through; never checked or stored.
   *
   * @todo Remove once no page from before can be open (README, Schema changes).
   */
  address: v.optional(postalAddressValidator),
  email: v.string(),
  firstName: v.string(),
  lastName: v.string(),
  /**
   * What a page loaded before the form stopped asking for a personnummer
   * still sends. Taken so its booking goes through; never checked or stored.
   *
   * @todo Remove once no page from before can be open (README, Schema changes).
   */
  personalNumber: v.optional(v.string()),
});

/**
 * The participant as stored: email lowercased, and the full name
 * ("First Last") next to its parts.
 */
const storedParticipantValidator = v.object({
  /**
   * The postal address, from when the form asked for one (to invoice). Nothing
   * writes or reads it.
   *
   * @todo Remove after production has no rows with it (README, Schema changes).
   */
  address: v.optional(postalAddressValidator),
  email: v.string(),
  /**
   * "Förnamn". Every new booking has it; rows made when the form asked for
   * one "För- och efternamn" have only `name`. Read it through
   * `participantNamePartsFromStored`.
   *
   * @todo Require once every row has it (README, Schema changes).
   */
  firstName: v.optional(v.string()),
  /**
   * "Efternamn", like `firstName`.
   *
   * @todo Require once every row has it (README, Schema changes).
   */
  lastName: v.optional(v.string()),
  /** The full name, "First Last": what emails, receipts and admin show. */
  name: v.string(),
  /**
   * The personnummer, sealed (`src/personalDataCrypto.ts`), from when the
   * form asked for one. Nothing writes or reads it.
   *
   * @todo Remove after production has no rows with it (README, Schema changes).
   */
  personalNumberEncrypted: v.optional(v.string()),
  /**
   * E.164. The form no longer asks for a phone number; nothing writes or
   * reads this.
   *
   * @todo Remove after production has no rows with it (README, Schema changes).
   */
  phone: v.optional(v.string()),
});

/** `BookingDetails`: what `bookings.start` takes and the admin API answers. */
export const bookingDetailsValidator = v.object({
  babyAge: v.union(v.string(), v.null()),
  health: v.string(),
  instagramHandle: v.union(v.string(), v.null()),
});

/**
 * `StoredBookingDetails` (`src/bookings.ts`): the details as a row holds
 * them. Read them through `bookingDetailsFromStored`, which turns an old
 * row's `note` into its health.
 */
const storedBookingDetailsValidator = v.object({
  babyAge: v.union(v.string(), v.null()),
  /**
   * "Har du tränat thaiboxning förut?", which the form no longer asks; nothing
   * writes or reads it.
   *
   * @todo Remove after production has no rows with it (README, Schema changes).
   */
  experience: v.optional(v.union(v.literal("new"), v.literal("some"), v.literal("experienced"))),
  /**
   * Every new booking has it; rows made before it existed have `note` instead.
   *
   * @todo Require once production has no rows without it (README, Schema changes).
   */
  health: v.optional(v.string()),
  instagramHandle: v.union(v.string(), v.null()),
  /**
   * The old "add me to the group chat" box; a handle given now means yes.
   *
   * @todo Remove after production has no rows with it (README, Schema changes).
   */
  joinGroupChat: v.optional(v.boolean()),
  /**
   * The old free-text note, read as `health`.
   *
   * @todo Remove after production has no rows with it (README, Schema changes).
   */
  note: v.optional(v.string()),
});

const sellerDetailsValidator = v.object({
  addressLines: v.array(v.string()),
  approvedForFSkatt: v.boolean(),
  name: v.string(),
  vat: sellerVatValidator,
});

/** `SellerPayment` (`src/payment.ts`): where participants pay and how soon. */
export const sellerPaymentValidator = v.object({
  bankgiro: v.union(v.string(), v.null()),
  swish: v.union(v.string(), v.null()),
  termsDays: v.number(),
});

/** `Seller`: what `settings.getSeller` answers and `settings.saveSeller` takes. */
export const sellerValidator = sellerDetailsValidator.extend({
  organisationNumber: v.string(),
  payment: sellerPaymentValidator,
});

/** `StoredSeller`: the `settings` row's seller, its organisation number sealed. */
export const storedSellerValidator = sellerDetailsValidator.extend({
  organisationNumberEncrypted: v.string(),
});

/**
 * `StoredReceipt` (`src/receipts.ts`): the fixed copy of what a paid
 * booking's receipt prints, seller included. Written once, with its number,
 * by `bookings.markPaid`, and never edited afterwards.
 */
export const receiptValidator = v.object({
  amountSek: v.number(),
  bookingReference: v.string(),
  buyerName: v.string(),
  /** The receipt a credit receipt takes back; `null` on a sale. */
  creditsNumber: v.union(v.string(), v.null()),
  issuedAt: v.number(),
  item: v.object({
    courseKind: courseKindValidator,
    courseTitle: localizedValidator,
    sessionCount: v.number(),
    sessions: v.array(
      v.object({ endTime: v.string(), startTime: v.string(), weekday: weekdayValidator }),
    ),
    sessionsPerWeek: v.number(),
    startDate: v.string(),
    weeks: v.number(),
  }),
  /** Only sales so far. A refund flow would add `credit`, in the same number series. */
  kind: v.literal("sale"),
  /** `<year>-<sequence>` (`2027-001`; older receipts `SBS-2027-0001`), from `receiptCounters`. */
  number: v.string(),
  payment: v.object({
    method: paymentMethodValidator,
    /** `YYYY-MM-DD`, the day the money arrived. */
    paidOn: v.string(),
  }),
  seller: v.object({
    addressLines: v.array(v.string()),
    approvedForFSkatt: v.boolean(),
    name: v.string(),
    organisationNumberEncrypted: v.string(),
  }),
  vat: v.union(
    v.object({ registered: v.literal(false) }),
    v.object({
      netSek: v.number(),
      ratePercent: v.number(),
      registered: v.literal(true),
      vatSek: v.number(),
    }),
  ),
});

/**
 * Where a booking is in its lifecycle: the `booking` machine's state
 * (`bookingMachine.ts`), one member per state, each holding only its own
 * data. Only the machine writes it.
 *
 * - `reserved`: its places are held (since `since`), not paid yet. Whether
 *   its confirmation arrived is the confirmation's to say.
 * - `paid`: marked paid, with the receipt's fixed copy.
 * - `free`: an admin let the participant in for free (`at`; `byName`, the
 *   admin's account name as it was then). Keeps its places; no receipt.
 * - `cancelled`: its places are free again.
 */
export const bookingStateValidator = v.union(
  v.object({ kind: v.literal("reserved"), since: v.number() }),
  v.object({ at: v.number(), kind: v.literal("paid"), receipt: receiptValidator }),
  v.object({ at: v.number(), byName: v.string(), kind: v.literal("free") }),
  v.object({ at: v.number(), kind: v.literal("cancelled") }),
);

/**
 * Whether the admins have heard of a booking: the `adminNotice` machine's
 * state (`bookingMachine.ts`), on the same row.
 *
 * - `pending`: not yet; they do by `notifyBy` at the latest.
 * - `sent`: their notification went (`at`).
 * - `skipped`: an admin marked it paid, let it in free or cancelled it first (`at`).
 */
export const adminNoticeStateValidator = v.union(
  v.object({ kind: v.literal("pending"), notifyBy: v.number() }),
  v.object({ at: v.number(), kind: v.literal("sent") }),
  v.object({ at: v.number(), kind: v.literal("skipped") }),
);

export type BookingState = Infer<typeof bookingStateValidator>;

/** A stored booking, without system fields. */
export const bookingFieldsValidator = v.object({
  /**
   * The token of the booking's own page (`src/accessToken.ts`), sealed: opened
   * only to write the link into the participant's emails.
   */
  accessTokenEncrypted: v.string(),
  /** The token's SHA-256 hash: what `bookings.byToken` finds the booking by. */
  accessTokenHash: v.string(),
  /** From the course's price for `sessionsPerWeek`, never from the client. */
  amountSek: v.number(),
  courseId: v.id("courses"),
  createdAt: v.number(),
  details: storedBookingDetailsValidator,
  /** When each email went out; `null` until then, and on seeded demo bookings. */
  emails: v.object({
    confirmationSentAt: v.union(v.number(), v.null()),
    receiptSentAt: v.union(v.number(), v.null()),
  }),
  locale: supportedLocaleValidator,
  participant: storedParticipantValidator,
  /** Short and unique, e.g. `Q2MXHP`. */
  reference: v.string(),
  /** Session ids of the course, in the order chosen. */
  sessionIds: v.array(v.string()),
  sessionsPerWeek: v.number(),
  /** Where it is in its lifecycle (`bookingStateValidator`). */
  state: bookingStateValidator,
  /** Whether the admins have heard of it (`adminNoticeStateValidator`). */
  adminNoticeState: adminNoticeStateValidator,
  updatedAt: v.number(),
});
