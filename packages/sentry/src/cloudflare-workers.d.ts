/** The part of the Workers runtime's own module that `server.workerd.ts` uses. */
declare module "cloudflare:workers" {
  /** Keeps the invocation of the current request alive until `promise` settles. */
  export function waitUntil(promise: Promise<unknown>): void;
}
