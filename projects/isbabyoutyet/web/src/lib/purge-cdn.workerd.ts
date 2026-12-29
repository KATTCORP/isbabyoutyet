import { exports } from "cloudflare:workers";
import { assertPurged } from "@/lib/workers-cache";

/** `purge-cdn.ts` for Cloudflare Workers: drops these tags from Workers Cache, everywhere. */
export function cdnTagDeleter() {
  return async (tags: Array<string>) => {
    assertPurged(await exports.AnonymousReads.purge(tags));
  };
}
