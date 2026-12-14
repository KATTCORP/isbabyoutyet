import { z } from "zod";

/** What a Convex deployment of this backend is given (`convex.config.ts` declares the same keys). */
export const convexEnvSchema = z.object({
  SITE_URL: z.url("SITE_URL must be a valid URL"),
  VERCEL_ENV: z.enum(["production", "preview"]).optional(),
});

/** The environment variables a Convex deployment is given. */
export type ConvexEnvInput = z.input<typeof convexEnvSchema>;
