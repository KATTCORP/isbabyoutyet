import { v } from "convex/values";
import type { Infer, PropertyValidators } from "convex/values";
import {
  courseKindValidator,
  localizedValidator,
  sellerVatValidator,
  weekdayValidator,
} from "./courseValidators";
import { supportedLocaleValidator } from "./i18n";

/** `BookingStatus` (`src/bookings.ts`): a booking as the admin pages list it. */
export const bookingStatusValidator = v.union(
  v.literal("cancelled"),
  v.literal("invoiced"),
  v.literal("paid"),
  v.literal("paying"),
  v.literal("unpaid"),
);

/** `ManualPaymentMethod` (`src/bookings.ts`): how an admin says the money of an invoiced booking came. */
export const manualPaymentMethodValidator = v.union(
  v.literal("bankgiro"),
  v.literal("swish"),
  v.literal("other"),
);

/** `ParticipantContact` (`src/bookings.ts`): an email address, or none. */
export const participantContactValidator = v.union(
  v.object({ email: v.string(), kind: v.literal("email") }),
  v.object({ kind: v.literal("none") }),
);

/** `PostalAddress`. Stored with the postal code as `NNN NN`. */
export const postalAddressValidator = v.object({
  city: v.string(),
  postalCode: v.string(),
  street: v.string(),
});

/** `BookingParticipant` as the booking form sends it, the personnummer as typed. */
export const participantInputValidator = v.object({
  address: postalAddressValidator,
  contact: participantContactValidator,
  firstName: v.string(),
  lastName: v.string(),
  personalNumber: v.string(),
});

/**
 * `StoredNameParts` (`src/bookings.ts`): the name as the form asked for it.
 * `fullOnly` is a booking made when the form asked for one "För- och
 * efternamn" (legacy): only `name` has it, and it is never split by guessing.
 */
export const storedNamePartsValidator = v.union(
  v.object({ firstName: v.string(), kind: v.literal("firstAndLast"), lastName: v.string() }),
  v.object({ kind: v.literal("fullOnly") }),
);

/**
 * The participant as stored: the full name ("First Last") next to its
 * parts, the contact as given (an email lowercased, or none), and the
 * personnummer only as sealed text (`src/personalDataCrypto.ts`), which
 * nobody reads in the dashboard.
 */
const storedParticipantValidator = v.object({
  address: postalAddressValidator,
  contact: participantContactValidator,
  /** The full name, "First Last": what emails, receipts and admin show. */
  name: v.string(),
  nameParts: storedNamePartsValidator,
  personalNumberEncrypted: v.string(),
});

/** `BookingDetails`: what `bookings.start` takes, a row stores and the admin API answers. */
export const bookingDetailsValidator = v.object({
  babyAge: v.union(v.string(), v.null()),
  health: v.string(),
  instagramHandle: v.union(v.string(), v.null()),
});

const sellerDetailsValidator = v.object({
  addressLines: v.array(v.string()),
  approvedForFSkatt: v.boolean(),
  name: v.string(),
  vat: sellerVatValidator,
});

/** `SellerPayment` (`src/payment.ts`): the Swish number participants pay, as the form sends it. */
export const sellerPaymentValidator = v.object({ swishNumber: v.string() });

/**
 * `StoredSellerPayment` (`src/payment.ts`): where participants pay, as the
 * `settings` row holds it. `swish`: the Swish Handel number (the payee
 * alias, ten digits) every payment request goes to. `legacyInvoice`: saved
 * before payments went through Swish, when Sofie invoiced by hand; kept as
 * it was (no booking reads it), and no booking can be made until she saves
 * a Swish number.
 */
export const storedSellerPaymentValidator = v.union(
  v.object({ kind: v.literal("swish"), swishNumber: v.string() }),
  v.object({
    bankgiro: v.union(v.string(), v.null()),
    kind: v.literal("legacyInvoice"),
    swish: v.union(v.string(), v.null()),
    termsDays: v.number(),
  }),
);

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
 * `ReceiptPayment` (`src/receipts.ts`): how a receipt's money came, as it
 * prints it. `swish`: Swish reported the payment request paid, with Swish's
 * own reference. `legacyManual`: an admin marked an invoiced booking paid
 * by hand (`bookings.markPaid`), saying how it came; every receipt from
 * before Swish payments is one.
 */
export const receiptPaymentValidator = v.union(
  v.object({
    method: v.literal("swish"),
    /** `YYYY-MM-DD`, the day Swish says it was paid (in Stockholm). */
    paidOn: v.string(),
    /** Swish's reference for the payment, as the payer's app shows it. */
    paymentReference: v.string(),
  }),
  v.object({
    method: v.literal("legacyManual"),
    /** `YYYY-MM-DD`, the day the money arrived. */
    paidOn: v.string(),
    via: manualPaymentMethodValidator,
  }),
);

/**
 * `StoredReceipt` (`src/receipts.ts`): the fixed copy of what a paid
 * booking's receipt prints, seller included. Written once, with its number,
 * in the mutation that marks the booking paid (`swish.applyStatus`, or
 * `bookings.markPaid` for an invoiced one), and never edited afterwards.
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
  /** `SBS-<year>-<sequence>`, from `receiptCounters`. */
  number: v.string(),
  payment: receiptPaymentValidator,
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

/** A Swish payment request a booking sent: our id for it, and the Swish number it pays. */
const swishRequestFields = {
  /** Our id for the request (`INSTRUCTION_ID_PATTERN`): what Swish's callback and answers name. */
  instructionId: v.string(),
  /** The Swish number it pays (the seller's, when it was sent): Swish's answer must match it. */
  payeeAlias: v.string(),
} satisfies PropertyValidators;

/** `PaymentFailure`: why Swish ended a request unpaid, short of it expiring. */
export const paymentFailureValidator = v.union(
  // The payer said no in the Swish app.
  v.object({ kind: v.literal("declined") }),
  // Swish refused or ended it, or its answer didn't match what was sent (`MISMATCH_*`).
  v.object({ code: v.string(), kind: v.literal("error") }),
);

/**
 * Where a booking is in its lifecycle: the `booking` machine's state
 * (`bookingMachine.ts`), one member per state, each holding only its own
 * data. Only the machine writes it.
 *
 * - `requestingPayment`: its places are held while a Swish payment request
 *   is being sent; held until `expiresAt` at the latest.
 * - `awaitingPayment`: Swish has the request (`token` opens it in the Swish
 *   app); its places are held until `expiresAt`.
 * - `paymentFailed`: Swish ended the request unpaid (`failure`); its places
 *   are free, and the participant may try again. It keeps the request, so
 *   a late answer about it is still read back and reconciled.
 * - `expired`: nobody paid in time; its places are free, and the participant
 *   may try again. It keeps the request, as `paymentFailed` does.
 * - `paid`: Swish reported it paid (or, for an invoiced booking, an admin
 *   marked it), with the receipt's fixed copy. Final.
 * - `cancelled`: an admin cancelled it; its places are free again. Final.
 * - `reserved` (legacy): booked before payments went through Swish, its
 *   places held while Sofie invoices it by hand; an admin marks it paid or
 *   cancels it. No new booking ends up here.
 */
export const bookingStateValidator = v.union(
  v.object({
    ...swishRequestFields,
    /** When the request runs out: the `PAYMENT_WINDOW_PASSED` timer. */
    expiresAt: v.number(),
    kind: v.literal("requestingPayment"),
    /** When this attempt to pay began. */
    since: v.number(),
  }),
  v.object({
    ...swishRequestFields,
    expiresAt: v.number(),
    kind: v.literal("awaitingPayment"),
    /** When Swish created the request. */
    requestedAt: v.number(),
    since: v.number(),
    /** Swish's `PaymentRequestToken`: opens the request in the Swish app (link or QR code). */
    token: v.string(),
  }),
  v.object({
    ...swishRequestFields,
    at: v.number(),
    failure: paymentFailureValidator,
    kind: v.literal("paymentFailed"),
  }),
  v.object({ ...swishRequestFields, at: v.number(), kind: v.literal("expired") }),
  v.object({ at: v.number(), kind: v.literal("paid"), receipt: receiptValidator }),
  v.object({ at: v.number(), kind: v.literal("cancelled") }),
  v.object({ kind: v.literal("reserved"), since: v.number() }),
);

/**
 * Whether the admins have heard of a booking: the `adminNotice` machine's
 * state (`bookingMachine.ts`), on the same row.
 *
 * - `awaitingPayment`: not yet, and not until it is paid.
 * - `pending`: paid; they hear of it by `notifyBy` at the latest.
 * - `sent`: their notification went (`at`).
 * - `skipped`: an admin marked it paid or cancelled it first (`at`).
 */
export const adminNoticeStateValidator = v.union(
  v.object({ kind: v.literal("awaitingPayment") }),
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
  details: bookingDetailsValidator,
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
