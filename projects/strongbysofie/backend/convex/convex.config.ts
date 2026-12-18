import { defineApp } from "convex/server";
import { v } from "convex/values";
import betterAuth from "@convex-dev/better-auth/convex.config";
import migrations from "@convex-dev/migrations/convex.config";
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
    // Where Swish is (`src/swish/client.ts`): its simulator on previews, the real API on
    // production, `fake` on local backends and in tests. The PEMs are the merchant
    // certificate, its key and Swish's root CA; `fake` needs none.
    SWISH_API_URL: v.optional(v.string()),
    SWISH_CERT_PEM: v.optional(v.string()),
    SWISH_KEY_PEM: v.optional(v.string()),
    SWISH_SERVER_CA_PEM: v.optional(v.string()),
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
// The data migrations a schema change needs (`migrations.ts`).
app.use(migrations);

export default app;
