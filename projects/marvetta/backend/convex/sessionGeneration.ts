/**
 * Weekly classes are stored as a rule (weekday + local time + zone) and
 * expanded into dated sessions about {@link SCHEDULE_HORIZON_WEEKS} weeks
 * ahead: when a class is published or its rule changes, and by the cron in
 * `crons.ts`, so the schedule never runs dry.
 */
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { DatabaseWriter } from "./_generated/server";
import { SCHEDULE_HORIZON_WEEKS } from "../src/studioOptions";
import { addDays, startOfLocalDay, toLocalDate, weeklyOccurrences } from "../src/zonedTime";
import { DAY_MS } from "../src/zonedTime";
import { demoBookedCount } from "../src/seedStudios/demoStudio";
import { isQueued } from "./bookingCore";
import { refreshDemoCourses } from "./demoStudio";
import type { StudioLocation } from "./validators";

export type NewSession = {
  endsAt: number;
  localDate: string;
  location: StudioLocation | null;
  offering: Doc<"offerings">;
  startsAt: number;
  studio: Doc<"studios">;
};

/**
 * Inserts one scheduled session with the offering's capacity and the
 * studio's zone. The demo studio's sessions get a plausible booked count.
 */
export async function insertSession(
  db: DatabaseWriter,
  session: NewSession,
): Promise<Id<"sessions">> {
  const capacity = session.offering.capacity;
  return await db.insert("sessions", {
    bookedCount: session.studio.isDemo
      ? demoBookedCount({ capacity, startsAt: session.startsAt })
      : 0,
    cancelledAt: null,
    cancelReason: null,
    capacity,
    endsAt: session.endsAt,
    icsSequence: 0,
    kind: session.offering.kind,
    localDate: session.localDate,
    location: session.location,
    offeringId: session.offering._id,
    startsAt: session.startsAt,
    status: "scheduled",
    studioId: session.studio._id,
    timeZone: session.offering.weekly?.timeZone ?? session.studio.timeZone,
    waitlistCount: 0,
  });
}

/**
 * Creates the missing future sessions of a published weekly class up to the
 * horizon, skipping dates that already have one (also a cancelled one), and
 * records how far it got. Returns how many sessions it created.
 */
export async function expandWeeklyClass(
  db: DatabaseWriter,
  opts: { now: number; offering: Doc<"offerings">; studio: Doc<"studios"> },
): Promise<number> {
  const offering = opts.offering;
  const weekly = offering.weekly;
  if (offering.kind !== "class" || offering.status !== "published" || weekly === null) {
    return 0;
  }
  const today = toLocalDate(opts.now, weekly.timeZone);
  const through = addDays({ date: today, days: SCHEDULE_HORIZON_WEEKS * 7 });
  const from =
    offering.scheduledThrough !== null && offering.scheduledThrough >= today
      ? addDays({ date: offering.scheduledThrough, days: 1 })
      : today;
  if (from > through) {
    return 0;
  }
  const existing = await db
    .query("sessions")
    .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
      q
        .eq("studioId", offering.studioId)
        .eq("offeringId", offering._id)
        .gte("startsAt", startOfLocalDay({ date: from, timeZone: weekly.timeZone })),
    )
    .take(200);
  const taken = new Set(existing.map((session) => session.localDate));
  let created = 0;
  const occurrences = weeklyOccurrences({
    from,
    rule: { ...weekly, durationMinutes: offering.durationMinutes },
    through,
  });
  for (const occurrence of occurrences) {
    if (occurrence.startsAt <= opts.now || taken.has(occurrence.localDate)) {
      continue;
    }
    await insertSession(db, {
      endsAt: occurrence.endsAt,
      localDate: occurrence.localDate,
      location: null,
      offering,
      startsAt: occurrence.startsAt,
      studio: opts.studio,
    });
    created += 1;
  }
  await db.patch("offerings", offering._id, { scheduledThrough: through });
  return created;
}

/** How far back the cron looks for queues to close. */
const WAITLIST_LOOKBACK_MS = 2 * DAY_MS;

/** Closes the queues of sessions and courses that have started. */
async function expireStartedWaitlists(
  db: DatabaseWriter,
  opts: { now: number; studioId: Id<"studios"> },
): Promise<void> {
  const started = await db
    .query("sessions")
    .withIndex("by_studioId_and_startsAt", (q) =>
      q
        .eq("studioId", opts.studioId)
        .gte("startsAt", opts.now - WAITLIST_LOOKBACK_MS)
        .lte("startsAt", opts.now),
    )
    .take(500);
  for (const session of started) {
    // A course's queue lives on the course (`sessionId` null) and closes
    // with its first session; a drop-in's lives on the session.
    for (const sessionId of [session._id, null]) {
      const entries = await db
        .query("waitlistEntries")
        .withIndex("by_studioId_and_offeringId_and_sessionId_and_position", (q) =>
          q
            .eq("studioId", opts.studioId)
            .eq("offeringId", session.offeringId)
            .eq("sessionId", sessionId),
        )
        .take(200);
      for (const entry of entries) {
        if (isQueued(entry)) {
          await db.patch("waitlistEntries", entry._id, { status: "expired" });
        }
      }
    }
    if (session.waitlistCount > 0) {
      await db.patch("sessions", session._id, { waitlistCount: 0 });
    }
  }
}

/** Keeps one studio's schedule fresh: expands classes, closes old queues. */
export const expandStudio = internalMutation({
  args: { studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const studio = await ctx.db.get("studios", args.studioId);
    if (!studio) {
      return 0;
    }
    const now = Date.now();
    const offerings = await ctx.db
      .query("offerings")
      .withIndex("by_studioId_and_status", (q) =>
        q.eq("studioId", studio._id).eq("status", "published"),
      )
      .take(200);
    let created = 0;
    for (const offering of offerings) {
      created += await expandWeeklyClass(ctx.db, { now, offering, studio });
    }
    await expireStartedWaitlists(ctx.db, { now, studioId: studio._id });
    if (studio.isDemo) {
      await refreshDemoCourses(ctx.db, { now, studio });
    }
    return created;
  },
  returns: v.number(),
});

const STUDIOS_PER_BATCH = 25;

/**
 * The cron's entry point: schedules {@link expandStudio} for every studio,
 * a page at a time, so no transaction grows with the number of studios.
 */
export const expandAll = internalMutation({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query("studios")
      .paginate({ cursor: args.cursor, numItems: STUDIOS_PER_BATCH });
    for (const studio of page.page) {
      await ctx.scheduler.runAfter(0, internal.sessionGeneration.expandStudio, {
        studioId: studio._id,
      });
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.sessionGeneration.expandAll, {
        cursor: page.continueCursor,
      });
    }
    return null;
  },
  returns: v.null(),
});
