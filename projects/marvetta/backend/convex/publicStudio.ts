/**
 * Public reads for the studio site (`marvetta.com/{slug}`): no sign-in, and
 * only published offerings and their sessions. Queries that depend on the
 * time take `now` from the client (round it to the minute so the query
 * cache is shared), since queries must not read the clock.
 */
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import type { DatabaseReader } from "./_generated/server";
import { sessionAvailability, spotsLeft } from "../src/bookingRules";
import { DAY_MS } from "../src/zonedTime";
import { DEMO_STUDIO_HANDLE } from "../src/seedStudios/demoStudio";
import { offeringSessions, waitingEntries } from "./bookingCore";
import {
  courseBookingValidator,
  publicOfferingValidator,
  publicSessionValidator,
  publicStudioValidator,
  studioPageValidator,
  toPublicOffering,
  toPublicPageContent,
  toPublicSession,
  toPublicStudio,
} from "./publicDto";
import type { CourseBooking, CourseDates, PublicSession, StudioPage } from "./publicDto";
import { resolveStudioSlug } from "./studioHandles";

const MAX_COURSE_SESSIONS = 60;

async function courseDates(
  db: DatabaseReader,
  offering: Doc<"offerings">,
): Promise<CourseDates | null> {
  if (offering.kind !== "course") {
    return null;
  }
  const sessions = (
    await offeringSessions(db, { from: 0, limit: MAX_COURSE_SESSIONS, offering })
  ).filter((session) => session.status === "scheduled");
  const first = sessions[0];
  const last = sessions.at(-1);
  if (!first || !last) {
    return null;
  }
  return {
    firstStartsAt: first.startsAt,
    lastStartsAt: last.startsAt,
    sessionCount: sessions.length,
  };
}

async function publishedOfferings(
  db: DatabaseReader,
  studioId: Id<"studios">,
): Promise<Array<Doc<"offerings">>> {
  return await db
    .query("offerings")
    .withIndex("by_studioId_and_status", (q) =>
      q.eq("studioId", studioId).eq("status", "published"),
    )
    .take(100);
}

async function studioPage(db: DatabaseReader, studio: Doc<"studios">): Promise<StudioPage> {
  const [page, offerings] = await Promise.all([
    db
      .query("studioPages")
      .withIndex("by_studioId", (q) => q.eq("studioId", studio._id))
      .unique(),
    publishedOfferings(db, studio._id),
  ]);
  const publicOfferings = await Promise.all(
    offerings.map(async (offering) =>
      toPublicOffering({ course: await courseDates(db, offering), offering }),
    ),
  );
  return {
    kind: "studio",
    offerings: publicOfferings,
    page: toPublicPageContent(page),
    studio: toPublicStudio(studio),
  };
}

/**
 * The studio page at `marvetta.com/{slug}`: the studio, its content and
 * published offerings; `{ kind: "redirect", handle }` for an old handle or a
 * placeholder id whose studio has claimed a name; or null.
 */
export const page = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const resolved = await resolveStudioSlug(ctx.db, args.slug);
    if (resolved === null) {
      return null;
    }
    if (resolved.kind === "redirect") {
      return { handle: resolved.slug, kind: "redirect" as const };
    }
    return await studioPage(ctx.db, resolved.studio);
  },
  returns: v.union(
    studioPageValidator,
    v.object({ handle: v.string(), kind: v.literal("redirect") }),
    v.null(),
  ),
});

/** The marketing site's demo studio page (booking switched off), or null before it is seeded. */
export const demo = query({
  args: {},
  handler: async (ctx) => {
    const resolved = await resolveStudioSlug(ctx.db, DEMO_STUDIO_HANDLE);
    if (resolved?.kind !== "studio" || !resolved.studio.isDemo) {
      return null;
    }
    return await studioPage(ctx.db, resolved.studio);
  },
  returns: v.union(studioPageValidator, v.null()),
});

const MAX_SITEMAP_HANDLES = 2000;

/**
 * Every studio's current handle, for the marketing site's `sitemap.xml`.
 * Studios still on a placeholder id are left out (their pages are
 * `noindex`), and so are old handles (they redirect).
 */
export const sitemapHandles = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query("studioHandles")
      .withIndex("by_handle")
      .take(MAX_SITEMAP_HANDLES);
    return rows.filter((row) => row.isCurrent).map((row) => row.handle);
  },
  returns: v.array(v.string()),
});

const MAX_SCHEDULE_WEEKS = 6;

/**
 * Published sessions from `now` through the next `weeks` weeks (1–6),
 * grouped by the studio's local date, with spots left and queue state.
 * Takes the page's slug, like `page`, so a page loads both at once; null
 * for a slug that doesn't serve a page (unknown, or one that redirects).
 */
export const schedule = query({
  args: { now: v.number(), slug: v.string(), weeks: v.number() },
  handler: async (ctx, args) => {
    const resolved = await resolveStudioSlug(ctx.db, args.slug);
    if (resolved?.kind !== "studio") {
      return null;
    }
    const studio = resolved.studio;
    const weeks = Math.min(Math.max(Math.trunc(args.weeks), 1), MAX_SCHEDULE_WEEKS);
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_studioId_and_startsAt", (q) =>
        q
          .eq("studioId", studio._id)
          .gt("startsAt", args.now)
          .lt("startsAt", args.now + weeks * 7 * DAY_MS),
      )
      .take(600);
    const offerings = new Map(
      (await publishedOfferings(ctx.db, studio._id)).map((offering) => [offering._id, offering]),
    );
    const days: Array<{ localDate: string; sessions: Array<PublicSession> }> = [];
    for (const session of sessions) {
      const offering = offerings.get(session.offeringId);
      if (!offering) {
        continue;
      }
      const row = toPublicSession({ now: args.now, offering, session });
      const day = days.at(-1);
      if (day?.localDate === session.localDate) {
        day.sessions.push(row);
      } else {
        days.push({ localDate: session.localDate, sessions: [row] });
      }
    }
    return { days, studio: toPublicStudio(studio) };
  },
  returns: v.union(
    v.object({
      days: v.array(v.object({ localDate: v.string(), sessions: v.array(publicSessionValidator) })),
      studio: publicStudioValidator,
    }),
    v.null(),
  ),
});

/** A published offering's studio, or null for a draft, archived or missing one. */
async function publishedOffering(
  db: DatabaseReader,
  offeringId: Id<"offerings">,
): Promise<{ offering: Doc<"offerings">; studio: Doc<"studios"> } | null> {
  const offering = await db.get("offerings", offeringId);
  if (offering?.status !== "published") {
    return null;
  }
  const studio = (await db.get("studios", offering.studioId))!;
  return { offering, studio };
}

async function courseBooking(
  db: DatabaseReader,
  opts: { now: number; offering: Doc<"offerings">; sessions: Array<Doc<"sessions">> },
): Promise<CourseBooking> {
  const scheduled = opts.sessions.filter((session) => session.status === "scheduled");
  const first = scheduled[0];
  const waiting = await waitingEntries(db, {
    offeringId: opts.offering._id,
    sessionId: null,
    studioId: opts.offering.studioId,
  });
  if (!first) {
    return { availability: "cancelled", spotsLeft: 0, waitlistCount: 0, waitlistOpen: false };
  }
  const left = Math.min(...scheduled.map((session) => spotsLeft(session)));
  const availability = sessionAvailability({
    bookedCount: first.capacity - left,
    capacity: first.capacity,
    now: opts.now,
    startsAt: first.startsAt,
    status: "scheduled",
  });
  return {
    availability,
    spotsLeft: left,
    waitlistCount: waiting.length,
    waitlistOpen: availability === "full",
  };
}

const UPCOMING_SESSION_LIMIT = 40;

/**
 * An offering's page: its details and sessions (every date of a course,
 * the next weeks of a class, open PT slots), and for a course whether a
 * new client can still book it. Takes the id as the URL has it: anything
 * that isn't an offering's id is null, like a draft.
 */
export const offering = query({
  args: { now: v.number(), offeringId: v.string() },
  handler: async (ctx, args) => {
    const offeringId = ctx.db.normalizeId("offerings", args.offeringId);
    const found = offeringId ? await publishedOffering(ctx.db, offeringId) : null;
    if (!found) {
      return null;
    }
    const isCourse = found.offering.kind === "course";
    const sessions = await offeringSessions(ctx.db, {
      from: isCourse ? 0 : args.now,
      limit: isCourse ? MAX_COURSE_SESSIONS : UPCOMING_SESSION_LIMIT,
      offering: found.offering,
    });
    return {
      course: isCourse
        ? await courseBooking(ctx.db, { now: args.now, offering: found.offering, sessions })
        : null,
      offering: toPublicOffering({
        course: await courseDates(ctx.db, found.offering),
        offering: found.offering,
      }),
      sessions: sessions.map((session) =>
        toPublicSession({ now: args.now, offering: found.offering, session }),
      ),
      studio: toPublicStudio(found.studio),
    };
  },
  returns: v.union(
    v.object({
      course: v.union(courseBookingValidator, v.null()),
      offering: publicOfferingValidator,
      sessions: v.array(publicSessionValidator),
      studio: publicStudioValidator,
    }),
    v.null(),
  ),
});

/** One session of a published offering, with its offering and studio; null for anything else. */
export const session = query({
  args: { now: v.number(), sessionId: v.string() },
  handler: async (ctx, args) => {
    const sessionId = ctx.db.normalizeId("sessions", args.sessionId);
    const found = sessionId ? await ctx.db.get("sessions", sessionId) : null;
    if (!found) {
      return null;
    }
    const published = await publishedOffering(ctx.db, found.offeringId);
    if (!published) {
      return null;
    }
    return {
      offering: toPublicOffering({
        course: await courseDates(ctx.db, published.offering),
        offering: published.offering,
      }),
      session: toPublicSession({ now: args.now, offering: published.offering, session: found }),
      studio: toPublicStudio(published.studio),
    };
  },
  returns: v.union(
    v.object({
      offering: publicOfferingValidator,
      session: publicSessionValidator,
      studio: publicStudioValidator,
    }),
    v.null(),
  ),
});
