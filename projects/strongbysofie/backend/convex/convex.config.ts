import { defineApp } from "convex/server";
import { v } from "convex/values";
import betterAuth from "@convex-dev/better-auth/convex.config";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import resend from "@convex-dev/resend/convex.config";
import stateMachines from "@convex-dev/state-machines/convex.config.js";

const app = defineApp({
  env: {
    BETTER_AUTH_SECRET: v.optional(v.string()),
    EMAIL_FROM: v.optional(v.string()),
    // `fake` on local backends and in tests (`src/localDevEnv.ts`): send through the fake sender.
    EMAIL_SENDER: v.optional(v.literal("fake")),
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
// The booking rate limits (`bookings.ts`, `bookingRateLimiter`).
app.use(rateLimiter);
// The booking emails' machine: its history, and the timers that retry them (`machines.ts`).
app.use(stateMachines);

export default app;
