import { v } from "convex/values";
import type { TableNames } from "./_generated/dataModel";
import { components } from "./_generated/api";
import { env, internalMutation } from "./_generated/server";

/**
 * Which tables a reset empties. Accounts stay: the demo admin, and anyone who
 * signed up on a preview to try something. Every table has to be listed, so a
 * new one can't be added without deciding.
 */
const EMPTIED_BY_RESET = {
  // The demo bookings' emails, which the bookings seed makes again.
  bookingEmails: true,
  bookings: true,
  // The calendar addresses admins may have subscribed to on a preview:
  // kept, like API keys, so they keep working after a push.
  calendarFeeds: false,
  // The demo course's cancelled class, which the bookings seed makes again, and its emails' links.
  classCancellationEmails: true,
  classCancellations: true,
  // Whether those addresses were ever fetched, kept with them.
  calendarFeedVisits: false,
  // Pending CDN purges finish by themselves; a deploy starts an empty cache anyway.
  cdnPurgeFlush: false,
  cdnPurgeTags: false,
  courses: true,
  // The old addresses of the courses the reset deletes.
  courseSlugHistory: true,
  // The demo bookings' emails' written content, and webhook events none claimed.
  bookingEmailContents: true,
  // The API calls name courses the reset deletes.
  mcpAuditLog: true,
  // People's own API keys, like their accounts: they made them, no seed does.
  mcpTokens: false,
  parkedWebhookEvents: true,
  // The receipt number series starts over with the demo bookings' receipts.
  receiptCounters: true,
  // The demo seller details; the bookings seed saves them again.
  settings: true,
  userProfiles: false,
} as const satisfies Record<TableNames, boolean>;

function tablesToEmpty() {
  const tables: Array<TableNames> = [];
  for (const [table, isEmptied] of Object.entries(EMPTIED_BY_RESET)) {
    if (isEmptied && isTableName(table)) {
      tables.push(table);
    }
  }
  return tables;
}

function isTableName(name: string): name is TableNames {
  return name in EMPTIED_BY_RESET;
}

/**
 * Empties the demo data so the seeds that run next start from nothing: a
 * preview always shows the seed its own code has, not what an earlier push
 * or a visitor left behind. `configureVercel.ts` runs it on every preview
 * deploy, before the seeds. It refuses on production, where the rows are
 * real.
 */
export const resetDemoData = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (env.VERCEL_ENV === "production") {
      throw new Error("Refusing to reset data on production");
    }
    let deleted = 0;
    for (const table of tablesToEmpty()) {
      // Demo-sized tables: a few courses and a few dozen bookings.
      const rows = await ctx.db.query(table).collect();
      for (const row of rows) {
        await ctx.db.delete(table, row._id);
      }
      deleted += rows.length;
    }
    // The machines' history of those rows (`stateMachines` component), which the seed writes again.
    let more = true;
    while (more) {
      const pruned = await ctx.runMutation(components.stateMachines.lib.prune, {
        before: Date.now() + 1,
      });
      more = pruned.more;
    }
    return { deleted };
  },
  returns: v.object({ deleted: v.number() }),
});
