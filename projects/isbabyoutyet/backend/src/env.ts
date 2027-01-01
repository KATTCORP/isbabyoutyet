import { z } from "zod";
import { lazyGetter } from "./utils";

export const convexEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(1),
  EMAIL_FROM: z.email(),
  RESEND_API_KEY: z.string().min(1),
  SITE_URL: z.url("SITE_URL must be a valid URL"),
  VAPID_PRIVATE_KEY: z.string().min(1),
  VAPID_PUBLIC_KEY: z.string().min(1),
  VAPID_SUBJECT: z.string().optional().default("mailto:admin@isbabyoutyet.com"),
  /** Set on production, by hand: without it no email is sent (`convex/emailSender.ts`). */
  VERCEL_ENV: z.enum(["production", "preview"]).optional(),
  WEB_BACKEND_SECRET: z.string().min(1).optional(),
});

/** The environment variables a Convex deployment is given, before the schema's defaults. */
export type ConvexEnvInput = z.input<typeof convexEnvSchema>;

export const convexEnv = lazyGetter(() => {
  return convexEnvSchema.parse(process.env);
});
