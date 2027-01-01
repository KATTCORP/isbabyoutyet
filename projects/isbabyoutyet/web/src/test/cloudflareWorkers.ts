import type {
  cache as RuntimeCache,
  exports as RuntimeExports,
  WorkerEntrypoint as RuntimeEntrypoint,
} from "cloudflare:workers";

/** Stands in for the Workers runtime's `cloudflare:workers` (aliased in `vitest.config.ts`). */
export const WorkerEntrypoint: typeof RuntimeEntrypoint = Object;

export const cache: typeof RuntimeCache = {
  purge: async () => ({ errors: [], success: true }),
};

/** The runtime fills this in from the entry module; a test does it itself. */
export const exports: Partial<typeof RuntimeExports> = {};
