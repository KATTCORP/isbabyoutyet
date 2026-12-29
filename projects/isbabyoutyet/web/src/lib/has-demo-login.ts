/**
 * True in local Vite DEV and on preview builds (`VITE_HAS_DEMO_LOGIN=true`, set by the
 * backend's `deployVercel.ts` on Vercel and `.env.preview` on Cloudflare). Production
 * builds leave this false so demo tooling (`DevBar`, login autofill, …) is omitted at the call site —
 * callers must use `{hasDemoLogin ? <DevBar /> : null}`, not mount a no-op.
 */
export const hasDemoLogin = import.meta.env.DEV || import.meta.env.VITE_HAS_DEMO_LOGIN === "true";
