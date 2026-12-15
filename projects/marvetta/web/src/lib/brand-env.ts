/**
 * Whether a build lets visitors switch brand directions (`?brand=` and the
 * floating picker). Vercel sets `VERCEL_ENV` to `production`, `preview` or
 * `development` at build time; local builds leave it unset. Only the
 * production deployment (marvetta.com) is locked to the default brand.
 *
 * No `@/` imports: `vite.config.ts` loads this module and turns the answer
 * into the `BRAND_PICKER` constant.
 */
export function brandPickerEnabled(vercelEnv: string | undefined) {
  return vercelEnv !== "production";
}
