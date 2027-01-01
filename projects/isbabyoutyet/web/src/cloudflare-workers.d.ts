/** The parts of the Workers runtime's own module that this app uses. */
declare module "cloudflare:workers" {
  type PurgeResult = {
    errors: Array<{ code: number; message: string }>;
    success: boolean;
  };

  /** Purges the cache in front of the entrypoint that calls it, and of no other. */
  export const cache: { purge(options: { tags: Array<string> }): Promise<PurgeResult> };

  /** This Worker's own entrypoints (`server.workers.ts`). */
  export const exports: {
    AnonymousReads: {
      fetch(request: Request): Promise<Response>;
      purge(tags: Array<string>): Promise<PurgeResult>;
    };
  };

  /** What a class extends to be an entrypoint. */
  export const WorkerEntrypoint: new () => object;
}
