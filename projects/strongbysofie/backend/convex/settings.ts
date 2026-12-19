/**
 * What Sofie sets up once at `/admin`: the seller details every receipt
 * prints, where participants pay (bankgiro, Swish) and how soon, and where
 * the year's receipt numbers carry on from her own. They live in the single `settings` row rather than in this public
 * repo, and the organisation number (a sole trader's is her personnummer) is
 * stored sealed. See the backend README's Receipts section.
 */
import { ConvexError, v } from "convex/values";
import { COURSES_CACHE_TAG } from "../src/cacheTags";
import { NO_PAYMENT_DETAILS } from "../src/payment";
import type { SellerPayment } from "../src/payment";
import { MAX_RECEIPT_SEQUENCE } from "../src/receipts";
import type { ReceiptSeries, ReceiptSeriesRejection } from "../src/receipts";
import { checkSeller } from "../src/seller";
import type { Seller, SellerRejection, SellerVat, StoredSeller } from "../src/seller";
import { stockholmDate } from "../src/timeZone";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { WithoutSystemFields } from "convex/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { sellerValidator } from "./bookingValidators";
import { requestCdnPurge } from "./cdnPurge";
import { openWithDeploymentKey, sealWithDeploymentKey } from "./personalData";

/** The seller details as stored, or `null` until someone saved them. */
export async function getStoredSeller(ctx: Pick<QueryCtx, "db">): Promise<StoredSeller | null> {
  const settings = await ctx.db.query("settings").first();
  return settings?.seller ?? null;
}

/**
 * Where participants pay and how soon, as saved with the seller details:
 * `null` until the seller details are saved, and {@link NO_PAYMENT_DETAILS}
 * for a row saved before there were any.
 */
export async function getSellerPayment(ctx: Pick<QueryCtx, "db">): Promise<SellerPayment | null> {
  const settings = await ctx.db.query("settings").first();
  if (!settings) {
    return null;
  }
  return settings.payment ?? NO_PAYMENT_DETAILS;
}

/**
 * Admins: the seller details, `{ seller: null }` until they are saved, and
 * `null` for anyone else. An organisation number that can't be opened (the
 * deployment's key changed) comes back empty, to be entered again.
 */
export const getSeller = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const settings = await ctx.db.query("settings").first();
    if (!settings) {
      return { seller: null };
    }
    const stored = settings.seller;
    const [organisationNumber] = await openWithDeploymentKey([
      { sealed: stored.organisationNumberEncrypted, what: "settings.seller.organisationNumber" },
    ]);
    const seller: Seller = {
      addressLines: stored.addressLines,
      approvedForFSkatt: stored.approvedForFSkatt,
      name: stored.name,
      organisationNumber: organisationNumber ?? "",
      payment: settings.payment ?? NO_PAYMENT_DETAILS,
      vat: stored.vat,
    };
    return { seller };
  },
  returns: v.union(v.object({ seller: v.union(sellerValidator, v.null()) }), v.null()),
});

/** A VAT setting as one comparable value: its rate, or `null` when not registered. */
function vatRate(vat: SellerVat) {
  return vat.registered ? vat.ratePercent : null;
}

/**
 * Saves `seller` after `checkSeller`, replacing what was there. Without the
 * admin check, for `saveSeller` and the seed. Throws a `SellerRejection`.
 */
export async function saveCheckedSeller(ctx: MutationCtx, seller: Seller) {
  const check = checkSeller(seller);
  if (!check.ok) {
    const rejection: SellerRejection = { code: "SELLER_REJECTED", problems: [...check.problems] };
    throw new ConvexError(rejection);
  }
  const accepted = check.seller;
  const stored: StoredSeller = {
    addressLines: accepted.addressLines,
    approvedForFSkatt: accepted.approvedForFSkatt,
    name: accepted.name,
    organisationNumberEncrypted: await sealWithDeploymentKey(accepted.organisationNumber),
    vat: accepted.vat,
  };
  const row: WithoutSystemFields<Doc<"settings">> = {
    payment: accepted.payment,
    seller: stored,
    updatedAt: Date.now(),
  };
  const existing = await ctx.db.query("settings").first();
  // The public course pages say whether their prices include VAT (`PublicCourse.priceVat`),
  // and the CDN keeps them: a changed VAT purges them.
  if (!existing || vatRate(existing.seller.vat) !== vatRate(accepted.vat)) {
    await requestCdnPurge(ctx, [COURSES_CACHE_TAG]);
  }
  if (existing) {
    await ctx.db.replace("settings", existing._id, row);
  } else {
    await ctx.db.insert("settings", row);
  }
}

/**
 * Admins: save the seller details that receipts issued from now on print.
 * Receipts already issued keep theirs. Throws `Not authenticated` / `Not
 * authorized` for anyone else, and a `ConvexError` `{ code:
 * "SELLER_REJECTED", problems }` (`SellerRejection`) for details that break
 * a rule (`checkSeller`).
 */
export const saveSeller = mutation({
  args: { seller: sellerValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await saveCheckedSeller(ctx, args.seller);
    return null;
  },
  returns: v.null(),
});

/**
 * `year`'s receipt series: its row, the number the next receipt gets
 * (`next`, `1` before any), and the highest the site itself issued
 * (`issuedUpTo`, `0` before any).
 */
async function receiptSeries(
  ctx: Pick<QueryCtx, "db">,
  year: number,
): Promise<ReceiptSeries & { readonly counter: Doc<"receiptCounters"> | null }> {
  const counter = await ctx.db
    .query("receiptCounters")
    .withIndex("by_year", (q) => q.eq("year", year))
    .unique();
  const next = counter?.next ?? 1;
  return { counter, issuedUpTo: counter?.issuedUpTo ?? next - 1, next, year };
}

/**
 * Admins: this year's receipt series (Stockholm's year): `next`, the
 * number the next receipt gets, and `issuedUpTo`, the highest the site
 * issued itself, which `next` must stay above. `null` for anyone else.
 */
export const getReceiptSeries = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const year = Number(stockholmDate(Date.now()).slice(0, 4));
    const series = await receiptSeries(ctx, year);
    return { issuedUpTo: series.issuedUpTo, next: series.next, year };
  },
  returns: v.union(
    v.object({ issuedUpTo: v.number(), next: v.number(), year: v.number() }),
    v.null(),
  ),
});

/**
 * Admins: say which number `year`'s next receipt gets, so the site's carry
 * on from the ones Sofie wrote herself: `next: 74` makes it `2026-074`.
 * Moving it up is always fine; it may come back down only to just above the
 * highest number the site has issued that year, so no number is ever given
 * twice. Throws `Not authenticated` / `Not authorized` for anyone else, and
 * a `ConvexError` `ReceiptSeriesRejection` otherwise.
 */
export const setNextReceiptNumber = mutation({
  args: { next: v.number(), year: v.number() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (
      !Number.isInteger(args.next) ||
      args.next < 1 ||
      args.next > MAX_RECEIPT_SEQUENCE ||
      !Number.isInteger(args.year) ||
      args.year < 2000 ||
      args.year > 9999
    ) {
      const rejection: ReceiptSeriesRejection = { code: "RECEIPT_NUMBER_INVALID" };
      throw new ConvexError(rejection);
    }
    const series = await receiptSeries(ctx, args.year);
    if (args.next <= series.issuedUpTo) {
      const rejection: ReceiptSeriesRejection = {
        code: "RECEIPT_NUMBER_TAKEN",
        issuedUpTo: series.issuedUpTo,
      };
      throw new ConvexError(rejection);
    }
    const row: WithoutSystemFields<Doc<"receiptCounters">> = {
      issuedUpTo: series.issuedUpTo,
      next: args.next,
      year: args.year,
    };
    if (series.counter) {
      await ctx.db.replace("receiptCounters", series.counter._id, row);
    } else {
      await ctx.db.insert("receiptCounters", row);
    }
    console.log("settings.receipt_series_set", {
      from: series.next,
      to: args.next,
      year: args.year,
    });
    return null;
  },
  returns: v.null(),
});
