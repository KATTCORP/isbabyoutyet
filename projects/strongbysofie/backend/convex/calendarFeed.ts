/**
 * Each admin's own calendar of every class: the web app serves it at
 * `/calendar/admin/<token>.ics` for their calendar app to subscribe to. No
 * sign-in (a calendar app can't sign in), so the token in the address is
 * the key: 256 random bits, one per admin (a `calendarFeeds` row by their
 * profile), shown to that admin only, and replaced (their old address
 * stops working at once; other admins' keep working) when they ask for a
 * new one. Every admin's feed shows the same: every course, with how many
 * are booked on each day, never who. A token whose admin is an admin no
 * longer answers nothing. The first fetch at a token is noted
 * (`calendarFeedVisits`), so `/admin` can tell each admin when their
 * current address isn't in any calendar yet.
 */
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { calendarFeedEarliestDate } from "../src/calendarFeed";
import { lastSessionDate } from "../src/courseRules";
import { stockholmDate } from "../src/timeZone";
import { adminProfile, requireAdminProfile } from "./adminAccess";
import { cancelledClassesOf } from "./classCancellations";
import { listLiveCourses } from "./courses";
import { spotHoldingBookings, spotsPerSession, takenBySession } from "./courseSpots";
import {
  courseSessionValidator,
  courseVenueValidator,
  localizedValidator,
  courseStatusValidator,
  publicCourseValidator,
  spotsPerSessionValidator,
} from "./courseValidators";

const TOKEN_BYTES = 32;
/** 32 bytes as base64url without padding. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function newFeedToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  const binary = [...bytes].map((byte) => String.fromCodePoint(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** The admin `profileId`'s feed row, or `null` before they made one. */
async function feedOf(ctx: Pick<QueryCtx, "db">, profileId: Id<"userProfiles">) {
  return await ctx.db
    .query("calendarFeeds")
    .withIndex("by_profileId", (q) => q.eq("profileId", profileId))
    .unique();
}

/**
 * The feed row with `token`, while the profile it belongs to is still an
 * admin's; `null` for any other token, one without a token's shape never
 * looked up.
 */
async function adminFeedByToken(ctx: Pick<QueryCtx, "db">, token: string) {
  if (!TOKEN_PATTERN.test(token)) {
    return null;
  }
  const row = await ctx.db
    .query("calendarFeeds")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();
  const profile = row ? await ctx.db.get("userProfiles", row.profileId) : null;
  return profile?.isAdmin === true ? row : null;
}

/** When a calendar app first fetched the feed at `token`, or `null` if none has. */
async function visitOf(ctx: Pick<QueryCtx, "db">, token: string) {
  return await ctx.db
    .query("calendarFeedVisits")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();
}

/**
 * A new token for the admin `profileId`, replacing their old one (whose
 * visit goes with it: the new address hasn't been fetched yet); answers it.
 * Other admins' tokens are left alone.
 */
async function replaceToken(ctx: MutationCtx, profileId: Id<"userProfiles">) {
  const existing = await feedOf(ctx, profileId);
  const token = newFeedToken();
  if (!existing) {
    await ctx.db.insert("calendarFeeds", { createdAt: Date.now(), profileId, token });
    return token;
  }
  const visit = await visitOf(ctx, existing.token);
  if (visit) {
    await ctx.db.delete("calendarFeedVisits", visit._id);
  }
  await ctx.db.patch("calendarFeeds", existing._id, { createdAt: Date.now(), token });
  return token;
}

/** The admin `profileId`'s token, made if they have none yet: for the demo seed. */
export async function ensureCalendarFeedToken(ctx: MutationCtx, profileId: Id<"userProfiles">) {
  return (await feedOf(ctx, profileId))?.token ?? (await replaceToken(ctx, profileId));
}

/**
 * Admins: their own feed's token, `{ token: null }` until they make one,
 * and when a calendar app first fetched it (`visitedAt`, ms; `null` if
 * none has yet); `null` for anyone else.
 */
export const getToken = query({
  args: {},
  handler: async (ctx) => {
    const profile = await adminProfile(ctx);
    if (!profile) {
      return null;
    }
    const token = (await feedOf(ctx, profile._id))?.token ?? null;
    const visit = token === null ? null : await visitOf(ctx, token);
    return { token, visitedAt: visit?.visitedAt ?? null };
  },
  returns: v.union(
    v.object({ token: v.union(v.string(), v.null()), visitedAt: v.union(v.number(), v.null()) }),
    v.null(),
  ),
});

/**
 * Notes that a calendar app fetched the feed at `token` (the web app calls
 * it when it serves `/calendar/admin/<token>.ics`): the first time only, so
 * the polling of a subscribed calendar writes nothing after that. A token
 * that isn't an admin's current one is ignored. No sign-in: the token is
 * the key.
 */
export const markVisited = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const row = await adminFeedByToken(ctx, args.token);
    if (!row || (await visitOf(ctx, row.token))) {
      return null;
    }
    await ctx.db.insert("calendarFeedVisits", { token: row.token, visitedAt: Date.now() });
    return null;
  },
  returns: v.null(),
});

/**
 * Admins: a new token for their own feed (the first, or one replacing
 * their old one, whose address then answers `404`). Answers it.
 */
export const rotate = mutation({
  args: {},
  handler: async (ctx) => {
    const profile = await requireAdminProfile(ctx);
    return await replaceToken(ctx, profile._id);
  },
  returns: v.string(),
});

/** One course as the feed shows it: no participant, only how many hold a place on each day. */
const feedCourseValidator = v.object({
  /** The classes Sofie cancelled (`CancelledClass`), earliest first. */
  cancelledClasses: publicCourseValidator.fields.cancelledClasses,
  id: v.string(),
  sessions: v.array(courseSessionValidator.extend({ booked: v.number() })),
  spotsPerSession: spotsPerSessionValidator,
  startDate: v.string(),
  /** A draft too: only admins see this calendar, and they may want to see what is being planned. */
  status: courseStatusValidator,
  title: localizedValidator,
  venue: courseVenueValidator,
  weeks: v.number(),
});

/**
 * Every live course, drafts included (marked so in the feed; a draft
 * published keeps its events, as their ids don't depend on its status), and whose
 * last class is within the feed's reach (`calendarFeedEarliestDate`),
 * earliest start first, each session day with how many bookings hold a
 * place on it (`spotHoldingBookings`), and the classes Sofie cancelled:
 * what `/calendar/admin/<token>.ics` shows, the same for every admin.
 * `null` for a token that isn't an admin's current one, or whose admin is
 * an admin no longer. No sign-in: the token is the key.
 */
export const courses = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!(await adminFeedByToken(ctx, args.token))) {
      return null;
    }
    const earliest = calendarFeedEarliestDate(stockholmDate(Date.now()));
    const live = await listLiveCourses(ctx);
    const listed = await Promise.all(
      live.map(async (course) => {
        const status = course.status;
        const last = lastSessionDate(course);
        // Over before the feed's reach: its bookings aren't read.
        if (last === null || last < earliest) {
          return [];
        }
        const taken = takenBySession(await spotHoldingBookings(ctx, course._id));
        return [
          {
            cancelledClasses: await cancelledClassesOf(ctx, course),
            id: course._id,
            sessions: course.sessions.map((session) => ({
              ...session,
              booked: taken.get(session.id) ?? 0,
            })),
            spotsPerSession: spotsPerSession(course),
            startDate: course.startDate,
            status,
            title: course.title,
            venue: course.venue,
            weeks: course.weeks,
          },
        ];
      }),
    );
    return listed.flat();
  },
  returns: v.union(v.array(feedCourseValidator), v.null()),
});
