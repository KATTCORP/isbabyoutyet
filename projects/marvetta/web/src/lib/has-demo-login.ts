/**
 * Whether this build lists the seeded test coaches on the login page: local
 * `vite dev`, and Vercel previews (the backend's `deployVercel.ts` writes
 * `VITE_HAS_DEMO_LOGIN=true`). Production builds leave it unset, so they
 * never show the picker.
 */
export const hasDemoLogin = import.meta.env.DEV || import.meta.env.VITE_HAS_DEMO_LOGIN === "true";
