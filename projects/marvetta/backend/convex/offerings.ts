/**
 * The coach's catalogue: create and edit offerings (both languages),
 * publish, unpublish and archive them, and manage their dated sessions. A
 * weekly class's sessions are generated from its rule; a course's and PT's
 * are added by date.
 */
import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { DatabaseWriter } from "./_generated/server";
import { MINUTE_MS, isLocalDate, isLocalTime, zonedToUtc } from "../src/zonedTime";
import { getOwn, studioError, studioMutation, studioQuery } from "./studioAccess";
import schema from "./schema";
import { expandWeeklyClass, insertSession } from "./sessionGeneration";
import {
  levelValidator,
  localizedTextValidator,
  locationValidator,
  offeringKindValidator,
} from "./validators";
import type { LocalizedText, OfferingKind } from "./validators";
import type { SupportedLocale } from "../src/i18n";

const offeringDocValidator = schema.doc("offerings");
const sessionDocValidator = schema.doc("sessions");

export const offeringInputValidator = v.object({
  capacity: v.number(),
  description: localizedTextValidator,
  durationMinutes: v.number(),
  level: levelValidator,
  priceOre: v.number(),
  summary: localizedTextValidator,
  tags: v.array(v.string()),
  title: localizedTextValidator,
  /** Classes: when it recurs, on the studio's clock. Null for courses and PT. */
  weekly: v.union(v.object({ startLocal: v.string(), weekday: v.number() }), v.null()),
});
export type OfferingInput = Infer<typeof offeringInputValidator>;

const MAX_PRICE_ORE = 10_000_000;
const MAX_CAPACITY = 500;
const MAX_TAGS = 10;

function isIntegerIn(value: number, range: { max: number; min: number }): boolean {
  return Number.isInteger(value) && value >= range.min && value <= range.max;
}

/**
 * Whether `text` is written in one of the studio's languages. Text in a
 * language the studio has turned off doesn't count: the page never shows it.
 */
export function writtenIn(opts: {
  languages: ReadonlyArray<SupportedLocale>;
  text: LocalizedText;
}): boolean {
  return opts.languages.some((language) =>
    (language === "sv" ? opts.text.sv : opts.text.en).trim(),
  );
}

/** Checks the editor's input for a kind of offering; throws `INVALID_INPUT`. */
export function checkOfferingInput(opts: {
  input: OfferingInput;
  kind: OfferingKind;
  languages: ReadonlyArray<SupportedLocale>;
}): void {
  const input = opts.input;
  const problems: Array<string> = [];
  if (!writtenIn({ languages: opts.languages, text: input.title })) {
    problems.push("a title in one of the studio's languages");
  }
  if (!isIntegerIn(input.priceOre, { max: MAX_PRICE_ORE, min: 0 })) {
    problems.push("a price in whole öre");
  }
  if (!isIntegerIn(input.capacity, { max: MAX_CAPACITY, min: 1 })) {
    problems.push(`a capacity of 1–${MAX_CAPACITY}`);
  }
  if (!isIntegerIn(input.durationMinutes, { max: 600, min: 5 })) {
    problems.push("a duration of 5–600 minutes");
  }
  if (input.tags.length > MAX_TAGS || input.tags.some((tag) => tag.length > 30)) {
    problems.push(`at most ${MAX_TAGS} short tags`);
  }
  if (opts.kind === "class") {
    const weekly = input.weekly;
    if (
      !weekly ||
      !isIntegerIn(weekly.weekday, { max: 7, min: 1 }) ||
      !isLocalTime(weekly.startLocal)
    ) {
      problems.push("a weekday (1–7) and start time (HH:mm)");
    }
  } else if (input.weekly !== null) {
    problems.push("no weekly rule (only classes repeat)");
  }
  if (problems.length > 0) {
    throw studioError("INVALID_INPUT", `An offering needs ${problems.join(", ")}.`);
  }
}

/** Future sessions nobody has booked or queued for. */
async function unbookedFutureSessions(
  db: DatabaseWriter,
  opts: { now: number; offering: Doc<"offerings"> },
): Promise<Array<Doc<"sessions">>> {
  const sessions = await db
    .query("sessions")
    .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
      q
        .eq("studioId", opts.offering.studioId)
        .eq("offeringId", opts.offering._id)
        .gt("startsAt", opts.now),
    )
    .take(200);
  return sessions.filter(
    (session) =>
      session.bookedCount === 0 && session.waitlistCount === 0 && session.status === "scheduled",
  );
}

/** Every offering of the studio (drafts and archived too), with its next session. */
export const list = studioQuery({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const offerings = await ctx.db
      .query("offerings")
      .withIndex("by_studioId_and_status", (q) => q.eq("studioId", ctx.studio._id))
      .take(200);
    const rows = [];
    for (const offering of offerings) {
      const next = await ctx.db
        .query("sessions")
        .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
          q.eq("studioId", ctx.studio._id).eq("offeringId", offering._id).gt("startsAt", args.now),
        )
        .first();
      rows.push({ nextStartsAt: next?.startsAt ?? null, offering });
    }
    return rows;
  },
  returns: v.array(
    v.object({ nextStartsAt: v.union(v.number(), v.null()), offering: offeringDocValidator }),
  ),
});

const MAX_LISTED_SESSIONS = 60;

/** One offering with its sessions: all of a course's, the upcoming ones otherwise. */
export const get = studioQuery({
  args: { now: v.number(), offeringId: v.id("offerings") },
  handler: async (ctx, args) => {
    const offering = await getOwn(ctx.db, { id: args.offeringId, table: "offerings" });
    const from = offering.kind === "course" ? 0 : args.now;
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
        q.eq("studioId", ctx.studio._id).eq("offeringId", offering._id).gte("startsAt", from),
      )
      .take(MAX_LISTED_SESSIONS);
    return { offering, sessions };
  },
  returns: v.object({ offering: offeringDocValidator, sessions: v.array(sessionDocValidator) }),
});

/** A new offering, as a draft. Sessions come when a class is published, or by date. */
export const create = studioMutation({
  args: { kind: offeringKindValidator, offering: offeringInputValidator },
  handler: async (ctx, args) => {
    checkOfferingInput({ input: args.offering, kind: args.kind, languages: ctx.studio.languages });
    const weekly = args.offering.weekly;
    return await ctx.db.insert("offerings", {
      ...args.offering,
      createdAt: Date.now(),
      kind: args.kind,
      scheduledThrough: null,
      status: "draft",
      studioId: ctx.studio._id,
      weekly: weekly && { ...weekly, timeZone: ctx.studio.timeZone },
    });
  },
  returns: v.id("offerings"),
});

/**
 * Saves the editor. A class whose day, time or length changes regenerates
 * its future sessions that nobody has booked; booked ones stay where they
 * are. A new capacity applies to future sessions (never below their
 * bookings).
 */
export const update = studioMutation({
  args: { offering: offeringInputValidator, offeringId: v.id("offerings") },
  handler: async (ctx, args) => {
    const existing = await getOwn(ctx.db, { id: args.offeringId, table: "offerings" });
    checkOfferingInput({
      input: args.offering,
      kind: existing.kind,
      languages: ctx.studio.languages,
    });
    const now = Date.now();
    const input = args.offering;
    const weekly = input.weekly && { ...input.weekly, timeZone: ctx.studio.timeZone };
    const ruleChanged =
      existing.kind === "class" &&
      (existing.durationMinutes !== input.durationMinutes ||
        existing.weekly?.weekday !== weekly?.weekday ||
        existing.weekly?.startLocal !== weekly?.startLocal ||
        existing.weekly?.timeZone !== weekly?.timeZone);
    if (ruleChanged) {
      for (const session of await unbookedFutureSessions(ctx.db, { now, offering: existing })) {
        await ctx.db.delete("sessions", session._id);
      }
    }
    await ctx.db.patch("offerings", existing._id, {
      ...input,
      scheduledThrough: ruleChanged ? null : existing.scheduledThrough,
      weekly,
    });
    const future = await ctx.db
      .query("sessions")
      .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
        q.eq("studioId", ctx.studio._id).eq("offeringId", existing._id).gt("startsAt", now),
      )
      .take(200);
    for (const session of future) {
      const capacity = Math.max(input.capacity, session.bookedCount);
      if (session.capacity !== capacity) {
        await ctx.db.patch("sessions", session._id, { capacity });
      }
    }
    const updated = (await ctx.db.get("offerings", existing._id))!;
    await expandWeeklyClass(ctx.db, { now, offering: updated, studio: ctx.studio });
    return null;
  },
  returns: v.null(),
});

/** Puts an offering on the studio page; a class gets its sessions now. */
export const publish = studioMutation({
  args: { offeringId: v.id("offerings") },
  handler: async (ctx, args) => {
    const offering = await getOwn(ctx.db, { id: args.offeringId, table: "offerings" });
    if (!writtenIn({ languages: ctx.studio.languages, text: offering.title })) {
      // E.g. written only in a language the studio has since turned off.
      throw studioError(
        "INVALID_INPUT",
        "Give the offering a title in one of the studio's languages.",
      );
    }
    if (offering.kind === "course") {
      const first = await ctx.db
        .query("sessions")
        .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
          q.eq("studioId", ctx.studio._id).eq("offeringId", offering._id),
        )
        .first();
      if (!first) {
        throw studioError("INVALID_INPUT", "Add the course's dates before publishing it.");
      }
    }
    await ctx.db.patch("offerings", offering._id, { status: "published" });
    const created = await expandWeeklyClass(ctx.db, {
      now: Date.now(),
      offering: { ...offering, status: "published" },
      studio: ctx.studio,
    });
    return { sessionsCreated: created };
  },
  returns: v.object({ sessionsCreated: v.number() }),
});

/**
 * Takes an offering off the page: back to a draft, or archived for good.
 * Future sessions nobody booked are removed; booked ones still run.
 */
export const withdraw = studioMutation({
  args: {
    offeringId: v.id("offerings"),
    status: v.union(v.literal("draft"), v.literal("archived")),
  },
  handler: async (ctx, args) => {
    const offering = await getOwn(ctx.db, { id: args.offeringId, table: "offerings" });
    const now = Date.now();
    let removed = 0;
    if (offering.kind === "class") {
      for (const session of await unbookedFutureSessions(ctx.db, { now, offering })) {
        await ctx.db.delete("sessions", session._id);
        removed += 1;
      }
    }
    await ctx.db.patch("offerings", offering._id, {
      scheduledThrough: offering.kind === "class" ? null : offering.scheduledThrough,
      status: args.status,
    });
    return { sessionsRemoved: removed };
  },
  returns: v.object({ sessionsRemoved: v.number() }),
});

const MAX_NEW_SESSIONS = 52;

/**
 * Adds dated sessions to a course or PT offering, on the studio's clock
 * (`localDate` + `startLocal`); each lasts the offering's duration.
 */
export const addSessions = studioMutation({
  args: {
    offeringId: v.id("offerings"),
    sessions: v.array(
      v.object({
        localDate: v.string(),
        /** Null: at the studio's own location. */
        location: v.union(locationValidator, v.null()),
        startLocal: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const offering = await getOwn(ctx.db, { id: args.offeringId, table: "offerings" });
    if (offering.kind === "class") {
      throw studioError("INVALID_INPUT", "A class's sessions come from its weekly rule.");
    }
    if (args.sessions.length === 0 || args.sessions.length > MAX_NEW_SESSIONS) {
      throw studioError("INVALID_INPUT", `Add 1–${MAX_NEW_SESSIONS} sessions at a time.`);
    }
    const now = Date.now();
    const ids = [];
    for (const input of args.sessions) {
      if (!isLocalDate(input.localDate) || !isLocalTime(input.startLocal)) {
        throw studioError("INVALID_INPUT", "Dates are YYYY-MM-DD and times HH:mm.");
      }
      const startsAt = zonedToUtc({
        date: input.localDate,
        time: input.startLocal,
        timeZone: ctx.studio.timeZone,
      });
      if (startsAt <= now) {
        throw studioError("INVALID_INPUT", "Sessions must be in the future.");
      }
      ids.push(
        await insertSession(ctx.db, {
          endsAt: startsAt + offering.durationMinutes * MINUTE_MS,
          localDate: input.localDate,
          location: input.location,
          offering,
          startsAt,
          studio: ctx.studio,
        }),
      );
    }
    return ids;
  },
  returns: v.array(v.id("sessions")),
});

/** Deletes a session nobody has booked or queued for (to cancel a booked one, use `schedule.cancelSession`). */
export const removeSession = studioMutation({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, args) => {
    const session = await getOwn(ctx.db, { id: args.sessionId, table: "sessions" });
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_studioId_and_sessionId", (q) =>
        q.eq("studioId", ctx.studio._id).eq("sessionId", session._id),
      )
      .first();
    if (bookings || session.waitlistCount > 0) {
      throw studioError("SESSION_HAS_BOOKINGS", "Cancel this session instead; people are booked.");
    }
    await ctx.db.delete("sessions", session._id);
    return null;
  },
  returns: v.null(),
});
