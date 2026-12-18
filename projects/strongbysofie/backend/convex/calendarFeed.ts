/**
 * Sofie's own calendar of every class: the web app serves it at
 * `/calendar/admin/<token>.ics` for her calendar app to subscribe to. No
 * sign-in (a calendar app can't sign in), so the token in the address is
 * the key: 256 random bits, kept in the single `calendarFeed` row, shown
 * to admins only, and replaced (the old address stops working at once)
 * when an admin asks for a new one. The feed says how many are booked on
 * each day, never who. The first fetch at a token is noted
 * (`calendarFeedVisits`), so `/admin` can say when the current address
 * isn't in any calendar yet.
 */
import type { WithoutSystemFields } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { calendarFeedEarliestDate } from "../src/calendarFeed";
import { lastSessionDate } from "../src/courseRules";
import { stockholmDate } from "../src/timeZone";
import { isAdminCaller, requireAdmin } from "./adminAccess";
import { listLiveCourses } from "./courses";
import { spotHoldingBookings, spotsPerSession, takenBySession } from "./courseSpots";
import {
  courseSessionValidator,
  courseVenueValidator,
  localizedValidator,
  courseStatusValidator,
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

async function feedRow(ctx: Pick<QueryCtx, "db">) {
  return await ctx.db.query("calendarFeed").first();
}

/** When a calendar app first fetched the feed at `token`, or `null` if none has. */
async function visitOf(ctx: Pick<QueryCtx, "db">, token: string) {
  return await ctx.db
    .query("calendarFeedVisits")
    .withIndex("by_token", (q) => q.eq("token", token))
    .first();
}

/**
 * A new token in the one row, replacing the old one; answers it. The old
 * token's visit goes with it: the new address hasn't been fetched yet.
 */
async function replaceToken(ctx: MutationCtx, existing: Doc<"calendarFeed"> | null) {
  if (existing) {
    const visit = await visitOf(ctx, existing.token);
    if (visit) {
      await ctx.db.delete("calendarFeedVisits", visit._id);
    }
  }
  const token = newFeedToken();
  const row: WithoutSystemFields<Doc<"calendarFeed">> = { createdAt: Date.now(), token };
  if (existing) {
    await ctx.db.replace("calendarFeed", existing._id, row);
  } else {
    await ctx.db.insert("calendarFeed", row);
  }
  return token;
}

/** The feed's token, made if there is none yet: for the demo seed. */
export async function ensureCalendarFeedToken(ctx: MutationCtx) {
  const existing = await feedRow(ctx);
  return existing?.token ?? (await replaceToken(ctx, null));
}

/**
 * Admins: the feed's token, `{ token: null }` until one is made, and when a
 * calendar app first fetched it (`visitedAt`, ms; `null` if none has yet);
 * `null` for anyone else.
 */
export const getToken = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdminCaller(ctx))) {
      return null;
    }
    const token = (await feedRow(ctx))?.token ?? null;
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
 * that isn't the current one is ignored. No sign-in: the token is the key.
 */
export const markVisited = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!TOKEN_PATTERN.test(args.token)) {
      return null;
    }
    const row = await feedRow(ctx);
    if (row?.token !== args.token || (await visitOf(ctx, args.token))) {
      return null;
    }
    await ctx.db.insert("calendarFeedVisits", { token: args.token, visitedAt: Date.now() });
    return null;
  },
  returns: v.null(),
});

/**
 * Admins: a new token for the feed (the first, or one replacing the old,
 * whose address then answers `404`). Answers it.
 */
export const rotate = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await replaceToken(ctx, await feedRow(ctx));
  },
  returns: v.string(),
});

/** One course as the feed shows it: no participant, only how many hold a place on each day. */
const feedCourseValidator = v.object({
  id: v.string(),
  sessions: v.array(courseSessionValidator.extend({ booked: v.number() })),
  spotsPerSession: spotsPerSessionValidator,
  startDate: v.string(),
  /** A draft too: only Sofie sees this calendar, and she may want to see what she is planning. */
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
 * place on it (`spotHoldingBookings`): what `/calendar/admin/<token>.ics`
 * shows. `null`
 * for a token that isn't the feed's current one. No sign-in: the token is
 * the key.
 */
export const courses = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!TOKEN_PATTERN.test(args.token)) {
      return null;
    }
    const row = await ctx.db
      .query("calendarFeed")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();
    if (!row) {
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
