/**
 * What Sofie sets up once at `/admin`: the seller details every receipt
 * prints, and the Swish number participants pay. They live in the single
 * `settings` row rather than in this public repo, and the organisation
 * number (a sole trader's is her personnummer) is stored sealed. See the
 * backend README's Receipts and Swish sections.
 */
import { ConvexError, v } from "convex/values";
import { COURSES_CACHE_TAG } from "../src/cacheTags";
import { formatSwishNumber } from "../src/payment";
import type { StoredSellerPayment } from "../src/payment";
import { checkSeller } from "../src/seller";
import type { Seller, SellerRejection, SellerVat, StoredSeller } from "../src/seller";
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
 * Where participants pay, as saved with the seller details: `null` until
 * they are saved (`payeeAlias` in `src/payment.ts` reads it).
 */
export async function getSellerPayment(
  ctx: Pick<QueryCtx, "db">,
): Promise<StoredSellerPayment | null> {
  const settings = await ctx.db.query("settings").first();
  return settings?.payment ?? null;
}

/**
 * Admins: the seller details, `{ seller: null }` until they are saved, and
 * `null` for anyone else. An organisation number that can't be opened (the
 * deployment's key changed) comes back empty, to be entered again, and so
 * does the Swish number of a row saved before Swish payments (its legacy
 * bankgiro details aren't shown).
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
      payment: {
        swishNumber:
          settings.payment.kind === "swish" ? formatSwishNumber(settings.payment.swishNumber) : "",
      },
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
    payment: { kind: "swish", swishNumber: accepted.payment.swishNumber },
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
