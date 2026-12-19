import { z } from "zod";
import { personalDataKeyProblem } from "./personalDataCrypto";

/** What a Convex deployment of this backend is given (`convex.config.ts` declares the same keys). */
export const convexEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(1),
  EMAIL_FROM: z.email(),
  /**
   * `fake` on local backends (and in tests): their email goes through the
   * fake sender (`convex/fakeEmailSender.ts`). Previews get it by
   * `VERCEL_ENV`; production never fakes, whatever this says.
   */
  EMAIL_SENDER: z.literal("fake").optional(),
  /**
   * Seals personnummer in the database (`personalDataCrypto.ts`): 32 random
   * bytes as base64. Once a deployment has stored data under a key, changing
   * it makes that data unreadable.
   */
  PERSONAL_DATA_KEY: z
    .string()
    .refine((value) => personalDataKeyProblem(value) === null, "must be 32 bytes as base64"),
  /**
   * Resend's sending key: production only. Previews (`VERCEL_ENV=preview`)
   * and backends marked `EMAIL_SENDER=fake` (local dev) send through the
   * fake sender (`convex/fakeEmailSender.ts`) and never have it.
   */
  RESEND_API_KEY: z.string().min(1).optional(),
  /**
   * The signing secret (`whsec_…`) of the Resend webhook that points at
   * production (`convex/resendWebhook.ts`). Without it the endpoint answers
   * `503` and delivery statuses stay at what the send answered.
   */
  RESEND_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
  SITE_URL: z.url("SITE_URL must be a valid URL"),
  /**
   * Where Swish is (`swish/client.ts`): Swish's simulator (MSS) on previews,
   * the real API on production (`swish/target.ts` checks which), `fake` on
   * local backends and in tests (pays after three seconds, no certificate).
   */
  SWISH_API_URL: z.union([z.literal("fake"), z.url()]),
  /**
   * The merchant certificate chain, its unencrypted private key, and
   * Swish's root CA, as PEM text (or base64 of it). Not a `.p12`: base64 of
   * one is over Convex's 8 KB limit for a value. `fake` needs none.
   */
  SWISH_CERT_PEM: z.string().min(1).optional(),
  SWISH_KEY_PEM: z.string().min(1).optional(),
  SWISH_SERVER_CA_PEM: z.string().min(1).optional(),
  VERCEL_ENV: z.enum(["production", "preview"]).optional(),
});

/** The environment variables a Convex deployment is given. */
export type ConvexEnvInput = z.input<typeof convexEnvSchema>;
