/**
 * The coming-soon page's waitlist. Public (no sign-in): anyone may join. One
 * row per email; joining again updates the row instead of adding another.
 * Read it in the Convex dashboard (Data → `waitlist`) or export it; see the
 * backend README.
 */
import { ConvexError, v } from "convex/values";
import type { Infer } from "convex/values";
import { mutation } from "./_generated/server";
import { normalizeWaitlistEntry } from "../src/waitlist";
import type { WaitlistField, WaitlistRole } from "../src/waitlist";
import { supportedLocaleValidator } from "./i18n";

export const waitlistRoleValidator = v.union(v.literal("coach"), v.literal("client")) satisfies {
  type: WaitlistRole;
};

export const waitlistJoinResultValidator = v.union(v.literal("joined"), v.literal("alreadyJoined"));

export type WaitlistJoinResult = Infer<typeof waitlistJoinResultValidator>;

/** What `waitlist.join` throws for input the form should have caught. */
export type WaitlistErrorData = { code: "INVALID_INPUT"; field: WaitlistField };

/**
 * Adds an email to the waitlist (`joined`), or updates the row it already has
 * (`alreadyJoined`) with the new role, city and locale. A filled-in honeypot
 * answers `joined` and stores nothing, so a bot learns nothing. Bad input
 * throws a `ConvexError` with {@link WaitlistErrorData}.
 */
export const join = mutation({
  args: {
    city: v.string(),
    email: v.string(),
    locale: supportedLocaleValidator,
    role: waitlistRoleValidator,
    website: v.string(),
  },
  handler: async (ctx, args): Promise<WaitlistJoinResult> => {
    const normalized = normalizeWaitlistEntry(args);
    if (normalized.kind === "bot") {
      return "joined";
    }
    if (normalized.kind === "invalid") {
      const data: WaitlistErrorData = { code: "INVALID_INPUT", field: normalized.field };
      throw new ConvexError(data);
    }
    const entry = normalized.entry;
    const now = Date.now();
    const existing = await ctx.db
      .query("waitlist")
      .withIndex("by_email", (q) => q.eq("email", entry.email))
      .unique();
    if (existing) {
      await ctx.db.patch("waitlist", existing._id, {
        city: entry.city,
        joinCount: existing.joinCount + 1,
        locale: args.locale,
        role: args.role,
        updatedAt: now,
      });
      return "alreadyJoined";
    }
    await ctx.db.insert("waitlist", {
      city: entry.city,
      createdAt: now,
      email: entry.email,
      joinCount: 1,
      locale: args.locale,
      role: args.role,
      updatedAt: now,
    });
    return "joined";
  },
  returns: waitlistJoinResultValidator,
});
