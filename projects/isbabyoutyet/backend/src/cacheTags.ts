/**
 * The one cache tag: everything the web app's CDN shares about a baby (its
 * page, manifest and share image) carries it, and a write to the baby's
 * public data purges it (`convex/triggers.ts`).
 */
export function babyCacheTag(babyId: string) {
  return `baby:${babyId}`;
}

/**
 * Names this app in the token `/api/cache/purge` checks
 * (`@workspace/cdn-purge`), so it is never another app's.
 */
export const CDN_PURGE_APP = "isbabyoutyet";
