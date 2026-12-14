import { v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import { internalMutation } from "./_generated/server";
import { resolveSupportedLocale } from "../src/i18n";
import type { SupportedLocale } from "../src/i18n";
import { resolveTimeZone } from "../src/timeZone";
import { tokenIdentifierForAuthUserId } from "./authIdentity";
import { getProfileByTokenIdentifier } from "./profile";

type ProfilePreferences = {
  locale: SupportedLocale;
  timeZone: string;
};

export function localeFromAcceptLanguage(acceptLanguage: string | null | undefined) {
  const primary = acceptLanguage?.split(",")[0]?.trim();
  return resolveSupportedLocale(primary);
}

/**
 * Creates the app profile row on first auth from the browser's language and
 * time zone; later calls leave a saved profile alone.
 */
export async function ensureUserProfileForAuthUser(
  ctx: MutationCtx,
  opts: {
    localeHint: string | null;
    timeZoneHint: string | null;
    userId: string;
  },
): Promise<ProfilePreferences> {
  const tokenIdentifier = tokenIdentifierForAuthUserId(opts.userId);
  const existing = await getProfileByTokenIdentifier(ctx, tokenIdentifier);
  if (existing) {
    return { locale: existing.locale, timeZone: existing.timeZone };
  }

  const locale = localeFromAcceptLanguage(opts.localeHint);
  const timeZone = resolveTimeZone(opts.timeZoneHint);
  await ctx.db.insert("userProfiles", {
    // Admins are made by hand in the Convex dashboard (README).
    isAdmin: false,
    locale,
    timeZone,
    tokenIdentifier,
    userId: opts.userId,
  });
  return { locale, timeZone };
}

/** Run by the Better Auth after hook on email sign-up and sign-in (`auth.ts`). */
export const ensureUserProfileForAuthUserMutation = internalMutation({
  args: {
    localeHint: v.union(v.string(), v.null()),
    timeZoneHint: v.union(v.string(), v.null()),
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ensureUserProfileForAuthUser(ctx, args);
  },
});
