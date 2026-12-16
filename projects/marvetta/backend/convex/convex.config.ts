import { defineApp } from "convex/server";
import { v } from "convex/values";
import betterAuth from "@convex-dev/better-auth/convex.config";
import migrations from "@convex-dev/migrations/convex.config";

const app = defineApp({
  env: {
    BETTER_AUTH_SECRET: v.optional(v.string()),
    /** Coach sign-up is closed while this is unset (`coachInvite.ts`). */
    COACH_INVITE_CODE: v.optional(v.string()),
    EMAIL_FROM: v.optional(v.string()),
    NODE_ENV: v.optional(v.string()),
    RESEND_API_KEY: v.optional(v.string()),
    SITE_URL: v.optional(v.string()),
    VERCEL_ENV: v.optional(v.union(v.literal("production"), v.literal("preview"))),
  },
});
app.use(betterAuth);
app.use(migrations);

export default app;
