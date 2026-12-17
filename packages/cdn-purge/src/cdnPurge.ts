/**
 * Dropping tagged responses from Vercel's CDN when a backend's data changes,
 * without a Vercel API token: Vercel lets a function purge its own project's
 * cache (`@vercel/functions`), so the backend asks the web app to, at
 * `POST /api/cache/purge`. Both sides already share a secret (Better Auth's),
 * and the bearer token is derived from it, so there is nothing to provision.
 *
 * - The backend calls {@link sendCdnPurge}.
 * - The web app's route answers with {@link handleCdnPurge}.
 */

import { z } from "zod";

/** The path the web app serves {@link handleCdnPurge} at. */
export const CDN_PURGE_PATH = "/api/cache/purge";

/** Vercel's limits: tags per call, and bytes per tag. */
const MAX_TAGS = 16;
const MAX_TAG_LENGTH = 256;

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
} as const satisfies HeadersInit;

/** Which app and secret a token is for. */
export type CdnPurgeKey = {
  /** Names the app, so one secret never makes the same token for two apps. */
  app: string;
  secret: string;
};

/** The bearer token both sides derive from the shared secret. */
export async function cdnPurgeToken(key: CdnPurgeKey) {
  const bytes = new TextEncoder().encode(`${key.app}:cdn-purge:v1:${key.secret}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Compares in time that doesn't depend on where the strings differ. The
 * expected length is no secret: every token is 64 hex digits.
 */
function sameString(a: string, b: string) {
  if (a.length !== b.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
}

/** A tag Vercel takes: not empty, at most 256 bytes, no comma (the separator). */
const tagSchema = z
  .string()
  .min(1)
  .refine((tag) => new TextEncoder().encode(tag).length <= MAX_TAG_LENGTH && !tag.includes(","));

/**
 * A purge request's body: `{ "tags": [...] }`, 1 to 16 tags.
 *
 * @internal Exported for tests.
 */
export const cdnPurgeBodySchema = z.object({
  tags: z.array(tagSchema).min(1).max(MAX_TAGS),
});

/** Whether a site URL is a developer's machine, which has no CDN to purge. */
export function isLocalSiteUrl(siteUrl: string) {
  const hostname = new URL(siteUrl).hostname;
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/** What {@link handleCdnPurge} needs from the web app. */
export type CdnPurgeHandlerOptions = {
  app: string;
  /**
   * Drops every response tagged with any of `tags` at once: Vercel's
   * `dangerouslyDeleteByTag` from `@vercel/functions`'s request context, or
   * `null` where there is none (not on Vercel), which answers `503`.
   */
  deleteByTag: ((tags: Array<string>) => Promise<void>) | null;
  /** The secret both sides share; `undefined` when unset, which answers `503`. */
  secret: string | undefined;
};

/** What the route answers. */
type CdnPurgeAnswer = { error: string } | { purged: Array<string> };

function json(answer: CdnPurgeAnswer, status: number) {
  return Response.json(answer, { headers: PRIVATE_HEADERS, status });
}

/**
 * The web app's `POST /api/cache/purge`: checks the bearer token, then drops
 * the tags in the body (`{ "tags": ["courses"] }`) from the CDN. Answers
 * `200` once Vercel has them, `401` for a wrong token, `400` for a body that
 * isn't one, and `503` when this deployment can't purge.
 */
export async function handleCdnPurge(request: Request, opts: CdnPurgeHandlerOptions) {
  if (opts.secret === undefined || opts.secret === "") {
    return json({ error: "Cache purge is not configured" }, 503);
  }
  const expected = `Bearer ${await cdnPurgeToken({ app: opts.app, secret: opts.secret })}`;
  if (!sameString(request.headers.get("Authorization") ?? "", expected)) {
    return json({ error: "Unauthorized" }, 401);
  }
  const body = cdnPurgeBodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return json({ error: "Expected { tags: string[] } with 1 to 16 tags" }, 400);
  }
  const tags = body.data.tags;
  if (opts.deleteByTag === null) {
    return json({ error: "This deployment can't purge its cache" }, 503);
  }
  await opts.deleteByTag(tags);
  return json({ purged: tags }, 200);
}

/** What {@link sendCdnPurge} sends, and where. */
export type CdnPurgeRequest = CdnPurgeKey & {
  /** The web app's origin, e.g. `https://strongbysofie.se`. */
  siteUrl: string;
  tags: ReadonlyArray<string>;
};

/** Thrown when the web app didn't purge; its message says why. */
export class CdnPurgeError extends Error {
  override name = "CdnPurgeError";
}

/**
 * Asks the web app at `siteUrl` to purge `tags`. Resolves once it has;
 * throws a {@link CdnPurgeError} with the status and answer otherwise.
 */
export async function sendCdnPurge(request: CdnPurgeRequest, fetcher: typeof fetch = fetch) {
  const response = await fetcher(new URL(CDN_PURGE_PATH, request.siteUrl), {
    body: JSON.stringify({ tags: request.tags }),
    headers: {
      Authorization: `Bearer ${await cdnPurgeToken(request)}`,
      "Content-Type": "application/json",
    },
    method: "POST",
  });
  if (!response.ok) {
    const answer = (await response.text().catch(() => "")).slice(0, 200);
    throw new CdnPurgeError(
      `Purging ${request.tags.join(", ")} at ${request.siteUrl} answered ${response.status}: ${answer}`,
    );
  }
}
