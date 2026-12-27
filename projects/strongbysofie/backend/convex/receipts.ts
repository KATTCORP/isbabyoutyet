/**
 * Issued receipts, opened to be printed: for the receipt email
 * (`bookingEmail.ts`) and for the PDFs an admin downloads at `/admin`, which
 * the browser makes from what `printable` answers. Nothing here logs what a
 * receipt says.
 */
import { v } from "convex/values";
import { compareReceiptNumbers, openedReceipt, receiptView } from "../src/receipts";
import type { Receipt, StoredReceipt } from "../src/receipts";
import type { SupportedLocale } from "../src/i18n";
import { internal } from "./_generated/api";
import { action, internalQuery } from "./_generated/server";
import { requireAdmin } from "./adminAccess";
import { MAX_LISTED_BOOKINGS } from "./bookings";
import { receiptValidator } from "./bookingValidators";
import { supportedLocaleValidator } from "./i18n";
import { openWithDeploymentKey } from "./personalData";

/** `receipt` with its seller's organisation number readable. Throws when it can't be opened. */
export async function openReceipt(receipt: StoredReceipt): Promise<Receipt> {
  const [organisationNumber] = await openWithDeploymentKey([
    {
      sealed: receipt.seller.organisationNumberEncrypted,
      what: `receipt ${receipt.number} seller.organisationNumber`,
    },
  ]);
  if (organisationNumber === null || organisationNumber === undefined) {
    throw new Error(`Receipt ${receipt.number} can't be printed: its seller is unreadable`);
  }
  return openedReceipt({ organisationNumber, receipt });
}

/**
 * The stored receipts of `bookingIds`, each once, for an admin only (throws
 * `Not authenticated` / `Not authorized`). Throws for a booking without a
 * receipt, and for more bookings than `bookings.listAll` lists.
 */
export const issued = internalQuery({
  args: { bookingIds: v.array(v.id("bookings")) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (args.bookingIds.length > MAX_LISTED_BOOKINGS) {
      throw new Error(`At most ${MAX_LISTED_BOOKINGS} receipts at a time`);
    }
    return await Promise.all(
      [...new Set(args.bookingIds)].map(async (bookingId) => {
        const booking = await ctx.db.get("bookings", bookingId);
        if (booking?.state.kind !== "paid") {
          throw new Error(`Booking ${bookingId} has no receipt`);
        }
        return { locale: booking.locale, receipt: booking.state.receipt };
      }),
    );
  },
  returns: v.array(v.object({ locale: supportedLocaleValidator, receipt: receiptValidator })),
});

/** A receipt as its email prints it, for a PDF. */
type PrintableReceipt = {
  heading: string;
  /** The language it was emailed in. */
  locale: SupportedLocale;
  number: string;
  /** `YYYY-MM-DD`, the day the money arrived. */
  paidOn: string;
  /** A value may span lines (`\n`). */
  rows: Array<{ label: string; value: string }>;
};

/**
 * Admins: the receipts of these paid bookings, ready to print, in the order
 * of their numbers. Each has the rows of its email (`receiptView`), in that
 * email's language, whether or not the email arrived and whether or not the
 * course still exists. All or nothing: one booking without a receipt, or one
 * receipt that can't be opened, throws, so what goes to the bookkeeping never
 * lacks one unnoticed.
 */
export const printable = action({
  args: { bookingIds: v.array(v.id("bookings")) },
  handler: async (ctx, args): Promise<Array<PrintableReceipt>> => {
    const found: Array<{ locale: SupportedLocale; receipt: StoredReceipt }> = await ctx.runQuery(
      internal.receipts.issued,
      { bookingIds: args.bookingIds },
    );
    const receipts = await Promise.all(
      found.map(async (stored): Promise<PrintableReceipt> => {
        const view = receiptView(await openReceipt(stored.receipt), stored.locale);
        return {
          heading: view.heading,
          locale: stored.locale,
          number: stored.receipt.number,
          paidOn: stored.receipt.payment.paidOn,
          rows: view.rows.map(([label, value]) => ({ label, value })),
        };
      }),
    );
    return receipts.toSorted((a, b) => compareReceiptNumbers(a.number, b.number));
  },
  returns: v.array(
    v.object({
      heading: v.string(),
      locale: supportedLocaleValidator,
      number: v.string(),
      paidOn: v.string(),
      rows: v.array(v.object({ label: v.string(), value: v.string() })),
    }),
  ),
});
