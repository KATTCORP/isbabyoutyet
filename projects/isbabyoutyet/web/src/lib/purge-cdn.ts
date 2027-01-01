/**
 * How to drop tags from the cache in front of the Worker: `purge-cdn.workerd.ts`,
 * through `#purge-cdn` (`imports` in `package.json`). Local development runs in
 * Node, where there is no cache: `null`, and the purge route says so.
 */
export function cdnTagDeleter(): ((tags: Array<string>) => Promise<void>) | null {
  return null;
}
