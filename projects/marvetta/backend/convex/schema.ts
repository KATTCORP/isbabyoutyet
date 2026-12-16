import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { supportedLocaleValidator } from "./i18n";
import { waitlistRoleValidator } from "./waitlist";

export default defineSchema({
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
