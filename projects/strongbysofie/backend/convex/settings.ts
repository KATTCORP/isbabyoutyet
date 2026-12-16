/**
 * What Sofie sets up once at `/admin`: the seller details every receipt
 * prints. They live in the single `settings` row rather than in this public
 * repo, and the organisation number (a sole trader's is her personnummer) is
 * stored sealed. See the backend README's Receipts section.
 */
import { ConvexError, v } from "convex/values";
import { checkSeller } from "../src/seller";
import type { Seller, SellerRejection, StoredSeller } from "../src/seller";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { sellerValidator } from "./bookingValidators";
import { openWithDeploymentKey, sealWithDeploymentKey } from "./personalData";

/** The seller details as stored, or `null` until someone saved them. */
export async function getStoredSeller(ctx: Pick<QueryCtx, "db">): Promise<StoredSeller | null> {
  const settings = await ctx.db.query("settings").first();
  return settings?.seller ?? null;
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
    const stored = await getStoredSeller(ctx);
    if (!stored) {
      return { seller: null };
    }
    const [organisationNumber] = await openWithDeploymentKey([
      { sealed: stored.organisationNumberEncrypted, what: "settings.seller.organisationNumber" },
    ]);
    const seller: Seller = {
      addressLines: stored.addressLines,
      approvedForFSkatt: stored.approvedForFSkatt,
      name: stored.name,
      organisationNumber: organisationNumber ?? "",
      vat: stored.vat,
    };
    return { seller };
  },
  returns: v.union(v.object({ seller: v.union(sellerValidator, v.null()) }), v.null()),
});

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
  const existing = await ctx.db.query("settings").first();
  if (existing) {
    await ctx.db.replace("settings", existing._id, { seller: stored, updatedAt: Date.now() });
  } else {
    await ctx.db.insert("settings", { seller: stored, updatedAt: Date.now() });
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
