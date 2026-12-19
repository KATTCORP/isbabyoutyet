/**
 * True when this backend has the demo admin (`DEMO_ADMIN` in the backend's
 * `seedCredentials.ts`): local `vite dev`, and Vercel preview builds, where
 * the backend's `deployVercel.ts` writes `VITE_HAS_DEMO_LOGIN=true`.
 * Production builds get `false`, so the login form never fills in the demo
 * credentials there.
 */
export const hasDemoLogin = import.meta.env.DEV || import.meta.env.VITE_HAS_DEMO_LOGIN === "true";

/**
 * The demo admin's password, where `hasDemoLogin` is on, for the login form
 * to fill in (`""` locally until `pnpm seed` has written one to
 * `.env.local`); `null` elsewhere. Random, so nobody needs to know it:
 * previews get a new one each deploy (`deployVercel.ts`).
 */
export const demoPassword = hasDemoLogin ? (import.meta.env.VITE_DEMO_PASSWORD ?? "") : null;
