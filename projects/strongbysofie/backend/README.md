# `@strongbysofie/backend`

Convex backend for [Strong by Sofie](../README.md). It is empty for now: the
schema and functions for bookings and the Swish integration come next.
Courses are not stored here; they are code in `src/` and change with a deploy.

- `pnpm dev` runs an anonymous local backend on ports 3230 (API) and 3231
  (HTTP actions), and `scripts/ensureLocalEnv.ts` gives it the env vars it
  needs. `pnpm reset-dev` wipes it.
- `scripts/deployVercel.ts` and `scripts/configureVercel.ts` are the Vercel
  build steps, adapted from Is Baby Out Yet? and Marvetta (see the project
  [Deploy](../README.md#deploy) section). Vercel variables they need are in
  `scripts/vercelEnv.ts`; a missing one fails the build before any push.
- Env vars the deployment reads are declared in `convex/convex.config.ts` and
  validated by `src/env.ts`.

Before writing Convex code, read `convex/_generated/ai/guidelines.md` if it
exists, or the guidelines in
[`../../isbabyoutyet/backend`](../../isbabyoutyet/backend/README.md).
