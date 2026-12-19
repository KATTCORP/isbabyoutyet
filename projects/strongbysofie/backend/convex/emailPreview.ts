/**
 * The admin's email preview (`/admin/emails`) renders in the browser from
 * `src/emailPreviews.ts`; this is its "send a test to me" button. It sends
 * the email the admin is looking at, with the made-up data, to the signed-in
 * admin's own address and to nobody else: the action takes no address. It
 * goes out like every other email (`deliverEmail`), so only production
 * sends it; a preview or a local backend only logs it (the fake sender).
 */
import { v } from "convex/values";
import { EMAIL_PREVIEW_IDS } from "../src/emailPreviewCatalog";
import { renderEmailPreview } from "../src/emailPreviews";
import { internal } from "./_generated/api";
import { action, internalQuery } from "./_generated/server";
import { requireAdmin } from "./adminAccess";
import { authComponent } from "./auth";
import { defaultEmailDeliveryDeps, deliverEmail } from "./authEmail";
import { supportedLocaleValidator } from "./i18n";

const emailPreviewIdValidator = v.union(...EMAIL_PREVIEW_IDS.map((id) => v.literal(id)));

/** The signed-in admin's own email address. Throws `Not authenticated` / `Not authorized` for anyone else. */
export const callerAdminEmail = internalQuery({
  args: {},
  handler: async (ctx) => {
    const caller = await requireAdmin(ctx);
    const user = await authComponent.getAnyUserById(ctx, caller.authUserId);
    if (!user?.email) {
      throw new Error("Your account has no email address");
    }
    return user.email;
  },
  returns: v.string(),
});

/**
 * Admins: send the previewed email (`email`, in its made-up `variant`,
 * `locale` and `vat`) to themselves. Answers the address it went to.
 */
export const sendTest = action({
  args: {
    email: emailPreviewIdValidator,
    locale: supportedLocaleValidator,
    variant: v.string(),
    /** `registered` or `unregistered`; anything else is `registered`. */
    vat: v.string(),
  },
  handler: async (ctx, args): Promise<{ to: string }> => {
    const to: string = await ctx.runQuery(internal.emailPreview.callerAdminEmail, {});
    await deliverEmail({
      attempt: 1,
      // A test email has no row whose status could follow, so no webhook events.
      deps: defaultEmailDeliveryDeps(null),
      idempotencyKey: null,
      render: async (envelope) => await renderEmailPreview(args, envelope),
      to,
      track: null,
    });
    return { to };
  },
  returns: v.object({ to: v.string() }),
});
