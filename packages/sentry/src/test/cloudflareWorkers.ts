/** Stands in for the Workers runtime's `cloudflare:workers` (aliased in `vitest.config.ts`). */
const pending: Array<Promise<unknown>> = [];

export function waitUntil(promise: Promise<unknown>) {
  pending.push(promise);
}

/** Resolves once everything passed to `waitUntil` has settled. */
export async function settleWaitUntil() {
  await Promise.all(pending.splice(0));
}
