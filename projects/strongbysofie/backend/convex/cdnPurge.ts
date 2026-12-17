/**
 * Drops tagged pages from the web app's CDN when what they show changes
 * (`src/cacheTags.ts`). A mutation calls {@link requestCdnPurge}; the purge
 * itself is the web app's (`/api/cache/purge`, `@workspace/cdn-purge`),
 * which may purge its own Vercel project without an API token.
 *
 * - **Coalesced:** a request only marks its tags; one flush, at most two
 *   seconds later, sends every marked tag in one call. An agent creating
 *   ten courses in a row purges once.
 * - **Durable:** the marks commit with the write, and the flush is a
 *   scheduled mutation (exactly once) that sends and then schedules itself
 *   again a minute later while any mark is left, so a failed or lost send
 *   is retried.
 * - **Twice:** a mark goes once the web app has purged its tag twice at the
 *   mark's latest version, the second time a minute after the first. A page
 *   that was rendered from the data before the write and reached the CDN
 *   after the first purge is dropped by the second.
 * - **Bounded:** a mark nobody could purge for an hour is given up, with an
 *   error: by then the CDN has refreshed every page on its own (shared
 *   pages are fresh for five minutes).
 *
 * A failed send throws, so Convex reports it (Sentry). Nothing happens
 * where `SITE_URL` is a developer's machine, or isn't set.
 */
import { isLocalSiteUrl, sendCdnPurge } from "@workspace/cdn-purge";
import { v } from "convex/values";
import { CDN_PURGE_APP } from "../src/cacheTags";
import { internal } from "./_generated/api";
import { env, internalAction, internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";

/** How long a request waits for others to share its flush. */
const COALESCE_MS = 2000;
/** When a flush runs again: the second purge, or a retry. */
const AGAIN_MS = 60_000;
/** How long a mark is retried before it is given up. */
const GIVE_UP_MS = 60 * 60_000;
/** Purges the web app must confirm at a mark's latest version. */
const PURGES_PER_MARK = 2;
/** Vercel takes at most 16 tags per call; this app has one. */
const MAX_TAGS_PER_SEND = 16;

const markValidator = v.object({ tag: v.string(), version: v.number() });

/** Whether this deployment has a CDN to purge. */
function cdnSiteUrl() {
  const siteUrl = env.SITE_URL;
  return siteUrl === undefined || isLocalSiteUrl(siteUrl) ? null : siteUrl;
}

/** Makes sure a flush runs by `at`: keeps an earlier one, or moves a later one forward. */
async function flushBy(ctx: MutationCtx, at: number) {
  const scheduled = await ctx.db.query("cdnPurgeFlush").first();
  if (scheduled && scheduled.at <= at) {
    return;
  }
  if (scheduled) {
    await ctx.scheduler.cancel(scheduled.scheduledId);
    await ctx.db.delete("cdnPurgeFlush", scheduled._id);
  }
  const scheduledId = await ctx.scheduler.runAt(at, internal.cdnPurge.flush, {});
  await ctx.db.insert("cdnPurgeFlush", { at, scheduledId });
}

/** Marks `tags` to be purged from the web app's CDN, in the caller's transaction. */
export async function requestCdnPurge(ctx: MutationCtx, tags: ReadonlyArray<string>) {
  if (cdnSiteUrl() === null) {
    return;
  }
  const now = Date.now();
  for (const tag of new Set(tags)) {
    const mark = await ctx.db
      .query("cdnPurgeTags")
      .withIndex("by_tag", (q) => q.eq("tag", tag))
      .unique();
    if (mark) {
      await ctx.db.patch("cdnPurgeTags", mark._id, {
        acks: 0,
        requestedAt: now,
        version: mark.version + 1,
      });
    } else {
      await ctx.db.insert("cdnPurgeTags", { acks: 0, requestedAt: now, tag, version: 1 });
    }
  }
  await flushBy(ctx, now + COALESCE_MS);
}

/** Sends every mark, and runs again a minute later while any is left. */
export const flush = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const scheduled of await ctx.db.query("cdnPurgeFlush").collect()) {
      await ctx.db.delete("cdnPurgeFlush", scheduled._id);
    }
    const now = Date.now();
    const marks = await ctx.db.query("cdnPurgeTags").take(MAX_TAGS_PER_SEND);
    const live = [];
    for (const mark of marks) {
      if (now - mark.requestedAt > GIVE_UP_MS) {
        console.error("cdn_purge.given_up", { tag: mark.tag });
        await ctx.db.delete("cdnPurgeTags", mark._id);
      } else {
        live.push({ tag: mark.tag, version: mark.version });
      }
    }
    if (live.length === 0) {
      return null;
    }
    await ctx.scheduler.runAfter(0, internal.cdnPurge.send, { marks: live });
    await flushBy(ctx, now + AGAIN_MS);
    return null;
  },
  returns: v.null(),
});

/** Asks the web app to purge the marks' tags; throws (and is reported) when it doesn't. */
export const send = internalAction({
  args: { marks: v.array(markValidator) },
  handler: async (ctx, args) => {
    const siteUrl = cdnSiteUrl();
    const secret = env.BETTER_AUTH_SECRET;
    if (siteUrl === null || secret === undefined) {
      throw new Error("A CDN purge needs SITE_URL and BETTER_AUTH_SECRET");
    }
    await sendCdnPurge({
      app: CDN_PURGE_APP,
      secret,
      siteUrl,
      tags: args.marks.map((mark) => mark.tag),
    });
    await ctx.runMutation(internal.cdnPurge.acknowledge, { marks: args.marks });
    return null;
  },
  returns: v.null(),
});

/** Counts a confirmed purge on each mark still at the version sent. */
export const acknowledge = internalMutation({
  args: { marks: v.array(markValidator) },
  handler: async (ctx, args) => {
    for (const sent of args.marks) {
      const mark = await ctx.db
        .query("cdnPurgeTags")
        .withIndex("by_tag", (q) => q.eq("tag", sent.tag))
        .unique();
      if (!mark || mark.version !== sent.version) {
        continue;
      }
      if (mark.acks + 1 >= PURGES_PER_MARK) {
        await ctx.db.delete("cdnPurgeTags", mark._id);
      } else {
        await ctx.db.patch("cdnPurgeTags", mark._id, { acks: mark.acks + 1 });
      }
    }
    return null;
  },
  returns: v.null(),
});
