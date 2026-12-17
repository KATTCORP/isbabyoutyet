import { defineApp } from "convex/server";
import { v } from "convex/values";
import betterAuth from "@convex-dev/better-auth/convex.config";
import resend from "@convex-dev/resend/convex.config";

const app = defineApp({
  env: {
    BETTER_AUTH_SECRET: v.optional(v.string()),
    EMAIL_FROM: v.optional(v.string()),
    NODE_ENV: v.optional(v.string()),
    PERSONAL_DATA_KEY: v.optional(v.string()),
    RESEND_API_KEY: v.optional(v.string()),
    RESEND_WEBHOOK_SECRET: v.optional(v.string()),
    SITE_URL: v.optional(v.string()),
    VERCEL_ENV: v.optional(v.union(v.literal("production"), v.literal("preview"))),
  },
});
app.use(betterAuth);
// Every booking email Resend accepted, and its webhook events (`resendComponent.ts`).
app.use(resend);

export default app;
