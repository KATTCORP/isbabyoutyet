/**
 * Data migrations (`@convex-dev/migrations`): rows written before Swish
 * payments, rewritten into today's shapes. `configure:vercel` runs every
 * one on each deploy (`runAll`) and waits for `deploymentStatus`; each
 * leaves a row already in today's shape alone, so a later run is a no-op.
 *
 * - **`upgradeBookings`**: the participant's email becomes a `contact`
 *   (`{ kind: "email" }`), its name parts `nameParts` (`fullOnly` for a row
 *   booked when the form asked for one "För- och efternamn", never split by
 *   guessing); the old form's `note` becomes `health` and its `phone`,
 *   `experience` and `joinGroupChat` go; `emails` goes (each email's own
 *   row says when it went); and a receipt marked paid by hand gets its
 *   method as `{ method: "legacyManual", via }`. Bookings in `reserved`
 *   stay there: it is the legacy state an admin still marks paid or cancels.
 * - **`upgradeSettings`**: the payment details saved before Swish payments
 *   (bankgiro, Swish, days to pay; or none) are kept as they were, tagged
 *   `legacyInvoice`, until Sofie saves her Swish number.
 *
 * **Deploy order.** Convex checks every stored row against the schema
 * before a migration can run, so on a backend with older rows these go in
 * three deploys (the backend README's Schema changes): first a schema that
 * takes both shapes (the `widened*` validators below as the tables'),
 * then this file's migrations run to completion, then today's schema.
 */
import { Migrations } from "@convex-dev/migrations";
import { validate } from "convex-helpers/validators";
import type { WithoutSystemFields } from "convex/server";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { components, internal } from "./_generated/api";
import type { DataModel, Doc } from "./_generated/dataModel";
import { internalQuery } from "./_generated/server";
import type { ReceiptPayment } from "../src/receipts";
import {
  bookingDetailsValidator,
  bookingFieldsValidator,
  bookingStateValidator,
  manualPaymentMethodValidator,
  participantContactValidator,
  postalAddressValidator,
  receiptValidator,
  storedNamePartsValidator,
  storedSellerPaymentValidator,
  storedSellerValidator,
} from "./bookingValidators";

export const migrations = new Migrations<DataModel>(components.migrations);

/** Any one migration, from the CLI: `convex run migrations:run '{"fn": "migrations:upgradeBookings"}'`. */
export const run = migrations.runner();

/** A booking's participant before contacts: always an email, the name parts only on newer rows. */
const participantBeforeContactsValidator = v.object({
  address: postalAddressValidator,
  email: v.string(),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: a row from before the form asked for it apart has none. */
  firstName: v.optional(v.string()),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: as `firstName`. */
  lastName: v.optional(v.string()),
  name: v.string(),
  personalNumberEncrypted: v.string(),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: the old form's phone number, which nothing reads. */
  phone: v.optional(v.string()),
});

/** A booking's details before the form asked exactly what Sofie's own form asks. */
const detailsBeforeHealthValidator = v.object({
  babyAge: v.union(v.string(), v.null()),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: the old form's question, which nothing reads. */
  experience: v.optional(v.union(v.literal("new"), v.literal("some"), v.literal("experienced"))),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: rows made before it existed have `note` instead. */
  health: v.optional(v.string()),
  instagramHandle: v.union(v.string(), v.null()),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: the old group-chat box; a handle given now means yes. */
  joinGroupChat: v.optional(v.boolean()),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: the old free-text note, which is now `health`. */
  note: v.optional(v.string()),
});

/** A paid booking whose receipt was marked paid by hand before receipts said so. */
const paidBeforeSwishValidator = v.object({
  at: v.number(),
  kind: v.literal("paid"),
  receipt: v.object({
    ...receiptValidator.fields,
    payment: v.object({ method: manualPaymentMethodValidator, paidOn: v.string() }),
  }),
});

/**
 * A `bookings` row as the first of the three deploys' schema takes it:
 * today's shape, or one written before Swish payments.
 */
export const widenedBookingFieldsValidator = v.object({
  ...bookingFieldsValidator.fields,
  details: v.union(bookingDetailsValidator, detailsBeforeHealthValidator),
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: when each email went; each email's own row says so now. */
  emails: v.optional(
    v.object({
      confirmationSentAt: v.union(v.number(), v.null()),
      receiptSentAt: v.union(v.number(), v.null()),
    }),
  ),
  participant: v.union(
    v.object({
      address: postalAddressValidator,
      contact: participantContactValidator,
      name: v.string(),
      nameParts: storedNamePartsValidator,
      personalNumberEncrypted: v.string(),
    }),
    participantBeforeContactsValidator,
  ),
  state: v.union(bookingStateValidator, paidBeforeSwishValidator),
});

export type WidenedBooking = Infer<typeof widenedBookingFieldsValidator>;

/** A `settings` row as the first deploy's schema takes it. */
export const widenedSettingsFieldsValidator = v.object({
  /** @todo Legacy, read only by `upgradeBookings`/`upgradeSettings`; goes once the narrow schema ships (README, Schema changes).: rows saved before payment details existed have none. */
  payment: v.optional(
    v.union(
      storedSellerPaymentValidator,
      v.object({
        bankgiro: v.union(v.string(), v.null()),
        swish: v.union(v.string(), v.null()),
        termsDays: v.number(),
      }),
    ),
  ),
  seller: storedSellerValidator,
  updatedAt: v.number(),
});

export type WidenedSettings = Infer<typeof widenedSettingsFieldsValidator>;

type BookingFields = WithoutSystemFields<Doc<"bookings">>;

/** A booking's participant in today's shape. */
function upgradeParticipant(participant: WidenedBooking["participant"]) {
  if ("contact" in participant) {
    return participant;
  }
  const { firstName, lastName } = participant;
  const upgraded: BookingFields["participant"] = {
    address: participant.address,
    contact: { email: participant.email, kind: "email" },
    name: participant.name,
    nameParts:
      firstName === undefined || lastName === undefined
        ? { kind: "fullOnly" }
        : { firstName, kind: "firstAndLast", lastName },
    personalNumberEncrypted: participant.personalNumberEncrypted,
  };
  return upgraded;
}

/** A booking's state in today's shape: a receipt marked paid by hand says so. */
function upgradeState(state: WidenedBooking["state"]): BookingFields["state"] {
  if (state.kind !== "paid") {
    return state;
  }
  const payment = state.receipt.payment;
  const upgraded: ReceiptPayment =
    "via" in payment || "paymentReference" in payment
      ? payment
      : { method: "legacyManual", paidOn: payment.paidOn, via: payment.method };
  return { ...state, receipt: { ...state.receipt, payment: upgraded } };
}

/**
 * A booking row in today's shape (`upgradeBookings`): every field named, so
 * the legacy ones (`emails`, the participant's `email`, `firstName`,
 * `lastName`, `phone`, the details' `note`, `experience`, `joinGroupChat`)
 * are left behind.
 */
export function upgradeBooking(row: WidenedBooking): BookingFields {
  return {
    accessTokenEncrypted: row.accessTokenEncrypted,
    accessTokenHash: row.accessTokenHash,
    adminNoticeState: row.adminNoticeState,
    amountSek: row.amountSek,
    courseId: row.courseId,
    createdAt: row.createdAt,
    details: {
      babyAge: row.details.babyAge,
      health: row.details.health ?? ("note" in row.details ? row.details.note : undefined) ?? "",
      instagramHandle: row.details.instagramHandle,
    },
    locale: row.locale,
    participant: upgradeParticipant(row.participant),
    reference: row.reference,
    sessionIds: row.sessionIds,
    sessionsPerWeek: row.sessionsPerWeek,
    state: upgradeState(row.state),
    updatedAt: row.updatedAt,
  };
}

/** A settings row in today's shape (`upgradeSettings`): payment details from before Swish, tagged. */
export function upgradeSettings(row: WidenedSettings): WithoutSystemFields<Doc<"settings">> {
  const payment = row.payment;
  return {
    payment:
      payment === undefined
        ? { bankgiro: null, kind: "legacyInvoice", swish: null, termsDays: 10 }
        : "kind" in payment
          ? payment
          : { ...payment, kind: "legacyInvoice" },
    seller: row.seller,
    updatedAt: row.updatedAt,
  };
}

/** A document's own fields, without `_id` and `_creationTime`. */
function fieldsOf<TDoc extends { _creationTime: number; _id: string }>(doc: TDoc) {
  const { _creationTime: _created, _id: _ownId, ...fields } = doc;
  return fields;
}

/**
 * Bookings written before Swish payments, in today's shape
 * (`upgradeBooking`). Round the booking machines on purpose: the states
 * keep their kind (a receipt's method is all that changes), so there are
 * no steps to record and no timers to wake.
 */
export const upgradeBookings = migrations.define({
  migrateOne: async (ctx, doc) => {
    const fields = fieldsOf(doc);
    if (validate(bookingFieldsValidator, fields)) {
      return;
    }
    if (!validate(widenedBookingFieldsValidator, fields, { throw: true })) {
      return;
    }
    await ctx.db.replace("bookings", doc._id, upgradeBooking(fields));
  },
  table: "bookings",
});

/** The settings row, its payment details from before Swish payments tagged `legacyInvoice` (`upgradeSettings`). */
export const upgradeSettingsRow = migrations.define({
  migrateOne: async (ctx, doc) => {
    const fields = fieldsOf(doc);
    if (
      validate(
        v.object({
          ...widenedSettingsFieldsValidator.fields,
          payment: storedSellerPaymentValidator,
        }),
        fields,
      )
    ) {
      return;
    }
    if (!validate(widenedSettingsFieldsValidator, fields, { throw: true })) {
      return;
    }
    await ctx.db.replace("settings", doc._id, upgradeSettings(fields));
  },
  table: "settings",
});

/** Every migration, in order: what `configure:vercel` runs on each deploy. */
const ALL = [internal.migrations.upgradeBookings, internal.migrations.upgradeSettingsRow];

/** Starts every migration that hasn't finished, one after the other. */
export const runAll = migrations.runner(ALL);

/** The migrations `configure:vercel` waits for, by name. */
const MIGRATION_NAMES = ["migrations:upgradeBookings", "migrations:upgradeSettingsRow"];

/** What `configure:vercel` polls: the migrations that failed, and whether all have finished. */
export const deploymentStatus = internalQuery({
  args: {},
  handler: async (ctx) => {
    const statuses = await migrations.getStatus(ctx, { migrations: MIGRATION_NAMES });
    return {
      failed: statuses.flatMap((status) =>
        status.error === undefined ? [] : [`${status.name}: ${status.error}`],
      ),
      isDone:
        statuses.length === MIGRATION_NAMES.length && statuses.every((status) => status.isDone),
    };
  },
  returns: v.object({ failed: v.array(v.string()), isDone: v.boolean() }),
});
