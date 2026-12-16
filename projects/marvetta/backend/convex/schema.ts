import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { supportedLocaleValidator } from "./i18n";
import { waitlistRoleValidator } from "./waitlist";

export default defineSchema({
  // One row per Better Auth user, created on first sign-up / sign-in
  // (`profileBootstrap.ts`). Better Auth's own tables live in its component.
  userProfiles: defineTable({
    locale: supportedLocaleValidator,
    timeZone: v.string(), // IANA zone, e.g. Europe/Stockholm
    tokenIdentifier: v.string(), // Stable Convex auth identity
    userId: v.string(), // Better Auth user ID
  })
    .index("by_userId", ["userId"])
    .index("by_tokenIdentifier", ["tokenIdentifier"]),

  // The coming-soon page's waitlist (`waitlist.ts`): one row per email.
  waitlist: defineTable({
    city: v.string(), // Free text; where to launch first
    createdAt: v.number(),
    email: v.string(), // Trimmed and lowercased
    joinCount: v.number(), // How many times this email has joined
    locale: supportedLocaleValidator, // The page's language when they last joined
    role: waitlistRoleValidator,
    updatedAt: v.number(),
  }).index("by_email", ["email"]),
});
