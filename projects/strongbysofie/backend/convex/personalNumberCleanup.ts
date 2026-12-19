/**
 * Deletes the personnummer bookings were stored with when the booking form
 * still asked for one (`participant.personalNumberEncrypted`). Nothing has
 * written or read it since; `configure:vercel` runs this on every deploy,
 * production included, until every deployment's rows are clean and the
 * schema drops the field. See the backend README's Schema changes.
 */
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

/**
 * Removes `personalNumberEncrypted` from every booking that has it, in one
 * transaction (a few hundred rows; a mutation may read thousands). Safe to
 * run again: a clean table changes nothing. Answers how many it cleared.
 */
export const removeFromBookings = internalMutation({
  args: {},
  handler: async (ctx) => {
    let cleared = 0;
    for await (const booking of ctx.db.query("bookings")) {
      const { personalNumberEncrypted, ...participant } = booking.participant;
      if (personalNumberEncrypted !== undefined) {
        await ctx.db.patch("bookings", booking._id, { participant });
        cleared += 1;
      }
    }
    return { cleared };
  },
  returns: v.object({ cleared: v.number() }),
});
