/**
 * Deletes what bookings were stored with when the booking form still asked
 * for it: the personnummer (`participant.personalNumberEncrypted`) and the
 * postal address (`participant.address`). Nothing writes or reads either;
 * `configure:vercel` runs this on every deploy, production included, until
 * every deployment's rows are clean and the schema drops both fields. See
 * the backend README's Schema changes.
 */
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

/**
 * Removes `personalNumberEncrypted` and `address` from every booking that
 * has either, in one transaction (a few hundred rows; a mutation may read
 * thousands). Safe to run again: a clean table changes nothing. Answers how
 * many bookings it cleared.
 */
export const removeFromBookings = internalMutation({
  args: {},
  handler: async (ctx) => {
    let cleared = 0;
    for await (const booking of ctx.db.query("bookings")) {
      const { address, personalNumberEncrypted, ...participant } = booking.participant;
      if (address !== undefined || personalNumberEncrypted !== undefined) {
        await ctx.db.patch("bookings", booking._id, { participant });
        cleared += 1;
      }
    }
    return { cleared };
  },
  returns: v.object({ cleared: v.number() }),
});
