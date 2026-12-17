import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { DEMO_STUDIO_HANDLE } from "../src/seedStudios/demoStudio";
import {
  DEMO_BOOKINGS_PER_EMAIL,
  DEMO_BOOKING_EFFECTS,
  LIVE_BOOKING_EFFECTS,
  bookingEffectsFor,
} from "./demoGuards";
import { isResetHour } from "./demoReset";
import {
  bookingCustomer,
  coachWithStudio,
  errorCode,
  frozenClock,
  setClock,
  setupBackend,
} from "./test.setup";
import type { TestBackend } from "./test.setup";

/** Tuesday 15 December 2026, 10:00 in Stockholm. */
const NOW = "2026-12-15T09:00:00.000Z";
/** Wednesday 16 December, 04:05 in Stockholm (CET): the cron's hour. */
const NEXT_NIGHT = "2026-12-16T03:05:00.000Z";
const DAY = 86_400_000;

type Demo = { studioId: Id<"studios">; t: TestBackend };

async function seedDemo(): Promise<Demo> {
  const t = setupBackend();
  await t.action(internal.seed.seedDemoStudio, {});
  const demo = (await t.query(api.publicStudio.demo, {}))!;
  return { studioId: demo.studio._id, t };
}

/**
 * For the two tests that run a whole reset: it wipes and re-seeds about 900
 * rows through convex-test. That takes under a second alone, but CI runs 19
 * workspaces' coverage at once, and there it has taken over 5 s.
 */
const FULL_RESET_TIMEOUT_MS = 30_000;

/** Tests below that start from a seeded demo studio, one backend each. */
const SEEDED_DEMO_TESTS = 9;

/**
 * One freshly seeded demo studio per test that needs one, seeded at `NOW`
 * while the file loads, as `seedStudios.test.ts` does: the seed writes about
 * 900 rows through convex-test, and that shouldn't count against one test's
 * time limit (on a busy CI runner it pushed resets past 5 s). Every test
 * still gets a backend of its own.
 */
async function seedDemosAt(iso: string): Promise<Array<Demo>> {
  using _clock = frozenClock(iso);
  const demos: Array<Demo> = [];
  for (let index = 0; index < SEEDED_DEMO_TESTS; index += 1) {
    demos.push(await seedDemo());
  }
  return demos;
}

const freshDemos = await seedDemosAt(NOW);

/** A demo studio seeded at `NOW` that no other test has touched. */
function seededDemo(): Demo {
  const demo = freshDemos.pop();
  if (!demo) {
    throw new Error("Raise SEEDED_DEMO_TESTS: more tests take a seeded demo than were seeded");
  }
  return demo;
}

/** The first open drop-in class on the demo's public schedule. */
async function openClass(demo: Demo, now: number) {
  const schedule = await demo.t.query(api.publicStudio.schedule, {
    now,
    slug: DEMO_STUDIO_HANDLE,
    weeks: 2,
  });
  return schedule!.days
    .flatMap((day) => day.sessions)
    .find(
      (session) =>
        session.kind === "class" && session.availability === "open" && session.startsAt > now + DAY,
    )!;
}

async function studioRows(demo: Demo) {
  return await demo.t.run(async (ctx) => {
    const studioId = demo.studioId;
    return {
      bookings: await ctx.db
        .query("bookings")
        .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
        .collect(),
      customers: await ctx.db
        .query("customers")
        .withIndex("by_studioId_and_createdAt", (q) => q.eq("studioId", studioId))
        .collect(),
      offerings: await ctx.db
        .query("offerings")
        .withIndex("by_studioId_and_status", (q) => q.eq("studioId", studioId))
        .collect(),
      seed: await ctx.db
        .query("demoSeeds")
        .withIndex("by_studioId", (q) => q.eq("studioId", studioId))
        .unique(),
      sessions: await ctx.db
        .query("sessions")
        .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
        .collect(),
      studio: await ctx.db.get("studios", studioId),
    };
  });
}

describe("the nightly reset", () => {
  test(
    "wipes visitors' bookings and changes, and re-dates the seed around the new day",
    async () => {
      using clock = frozenClock(NOW);
      const demo = seededDemo();
      const before = await studioRows(demo);
      const session = await openClass(demo, clock.now);
      const booked = await demo.t.mutation(api.booking.bookSession, {
        customer: bookingCustomer({ email: "visitor@example.com", name: "Vera Visitor" }),
        sessionId: session._id,
      });
      expect(
        await demo.t.query(api.booking.byToken, { now: clock.now, token: booked.token }),
      ).not.toBeNull();
      // Someone who signed in as the owner (or a bug) changed the look and a class.
      await demo.t.run(async (ctx) => {
        await ctx.db.patch("studios", demo.studioId, { name: "Edited", theme: "stage" });
        await ctx.db.patch("offerings", before.offerings[0]!._id, { priceOre: 1 });
        const { _creationTime, _id, ...fields } = before.offerings[0]!;
        await ctx.db.insert("offerings", { ...fields, title: { en: "Extra", sv: "Extra" } });
      });

      const night = setClock(NEXT_NIGHT);
      await demo.t.action(internal.demoReset.nightly, {});

      expect(
        await demo.t.query(api.booking.byToken, { now: night, token: booked.token }),
      ).toBeNull();
      const after = await studioRows(demo);
      expect(after.studio).toMatchObject({
        _id: demo.studioId,
        bookingState: "open",
        handle: DEMO_STUDIO_HANDLE,
        name: "Norrsken Studio",
        placeholderId: before.studio!.placeholderId,
        theme: "botanical",
      });
      expect(after.seed?.seededAt).toBe(night);
      // The seed's offerings keep their ids; the extra one is gone.
      expect(after.offerings.map((offering) => offering._id).toSorted()).toStrictEqual(
        before.offerings.map((offering) => offering._id).toSorted(),
      );
      expect(
        after.offerings.find((offering) => offering._id === before.offerings[0]!._id)?.priceOre,
      ).toBe(before.offerings[0]!.priceOre);
      expect(after.customers.map((customer) => customer.email)).not.toContain(
        "visitor@example.com",
      );
      expect(after.customers).toHaveLength(before.customers.length);
      // History just behind the new day, attended; upcoming just ahead.
      const attended = after.bookings.filter((booking) => booking.status === "attended");
      expect(Math.max(...attended.map((booking) => booking.startsAt))).toBeGreaterThan(
        night - 3 * DAY,
      );
      expect(Math.max(...attended.map((booking) => booking.startsAt))).toBeLessThan(night);
      expect(
        after.bookings.some(
          (booking) => booking.status === "confirmed" && booking.startsAt > night,
        ),
      ).toBe(true);
    },
    FULL_RESET_TIMEOUT_MS,
  );

  test("skips a studio a visitor used in the last hour, and catches it the next night", async () => {
    using clock = frozenClock(NOW);
    const demo = seededDemo();
    const session = await openClass(demo, clock.now);
    setClock("2026-12-16T02:30:00.000Z");
    const booked = await demo.t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({ email: "night.owl@example.com" }),
      sessionId: session._id,
    });

    setClock(NEXT_NIGHT);
    expect(await demo.t.action(internal.demoReset.resetAll, { force: false })).toStrictEqual({
      failed: 0,
      reset: 0,
      skipped: 1,
    });
    expect(
      await demo.t.query(api.booking.byToken, { now: Date.now(), token: booked.token }),
    ).not.toBeNull();

    const next = setClock(new Date(Date.parse(NEXT_NIGHT) + DAY).toISOString());
    await demo.t.action(internal.demoReset.nightly, {});
    expect(await demo.t.query(api.booking.byToken, { now: next, token: booked.token })).toBeNull();
  });

  test("does nothing outside 04:00 in Stockholm", async () => {
    using clock = frozenClock(NOW);
    const demo = seededDemo();
    const seededAt = (await studioRows(demo)).seed?.seededAt;
    expect(seededAt).toBe(clock.now);
    setClock("2026-12-16T12:00:00.000Z");
    await demo.t.action(internal.demoReset.nightly, {});
    expect((await studioRows(demo)).seed?.seededAt).toBe(seededAt);
  });

  test("runs at 04:00 local time in winter and summer", () => {
    expect(isResetHour(Date.parse("2026-12-16T03:05:00.000Z"))).toBe(true);
    expect(isResetHour(Date.parse("2026-12-16T02:05:00.000Z"))).toBe(false);
    expect(isResetHour(Date.parse("2027-07-01T02:05:00.000Z"))).toBe(true);
    expect(isResetHour(Date.parse("2027-07-01T03:05:00.000Z"))).toBe(false);
  });

  test("refuses a real studio, even one registered by mistake", async () => {
    using _clock = frozenClock(NOW);
    const t = setupBackend();
    const coach = await coachWithStudio(t, { name: "Riktig Studio", subject: "coach-1" });
    await expect(
      t.action(internal.demoReset.resetStudio, { force: true, studioId: coach.studioId }),
    ).rejects.toThrow("isn't a demo studio");
    await t.run(async (ctx) => {
      await ctx.db.patch("studios", coach.studioId, { isDemo: true });
    });
    await expect(
      t.action(internal.demoReset.resetStudio, { force: true, studioId: coach.studioId }),
    ).rejects.toThrow("no seed is registered");
  });

  test(
    "a reset that stopped half-way is finished by the next night's",
    async () => {
      using _clock = frozenClock(NOW);
      const demo = seededDemo();
      const seeded = await studioRows(demo);
      await demo.t.mutation(internal.demoReset.beginReset, {
        force: true,
        studioId: demo.studioId,
      });
      await demo.t.mutation(internal.demoReset.wipeBatch, { studioId: demo.studioId });
      const halfWay = await studioRows(demo);
      expect(halfWay.studio?.bookingState).toBe("paused");
      expect(halfWay.seed?.seededAt).toBeNull();
      expect(halfWay.bookings.length).toBeLessThan(seeded.bookings.length);
      // Booking waits for the reset.
      expect(
        await errorCode(
          demo.t.mutation(api.booking.bookSession, {
            customer: bookingCustomer({}),
            sessionId: seeded.sessions.at(-1)!._id,
          }),
        ),
      ).toBe("BOOKING_PAUSED");

      setClock(NEXT_NIGHT);
      await demo.t.action(internal.demoReset.nightly, {});
      const after = await studioRows(demo);
      expect(after.studio?.bookingState).toBe("open");
      expect(after.bookings).toHaveLength(seeded.bookings.length);
    },
    FULL_RESET_TIMEOUT_MS,
  );

  test("seeds only offerings the studio's seed has", async () => {
    using _clock = frozenClock(NOW);
    const demo = seededDemo();
    await expect(
      demo.t.mutation(internal.demoReset.seedBookings, {
        now: Date.now(),
        offeringKey: "boxing",
        studioId: demo.studioId,
      }),
    ).rejects.toThrow('No seed offering "boxing"');
  });

  test("a studio that fails is reported and the rest still run", async () => {
    using _clock = frozenClock(NOW);
    const demo = seededDemo();
    await demo.t.run(async (ctx) => {
      const { _creationTime, _id, ...fields } = (await ctx.db.get("studios", demo.studioId))!;
      const coachStudio = await ctx.db.insert("studios", { ...fields, isDemo: false });
      await ctx.db.insert("demoSeeds", {
        seed: "kraftMuayThai",
        seededAt: null,
        studioId: coachStudio,
      });
    });
    setClock(NEXT_NIGHT);
    expect(await demo.t.action(internal.demoReset.resetAll, { force: false })).toStrictEqual({
      failed: 1,
      reset: 1,
      skipped: 0,
    });
  });
});

describe("booking a demo studio", () => {
  test(`one email gets ${DEMO_BOOKINGS_PER_EMAIL} bookings a day; others still can`, async () => {
    using clock = frozenClock(NOW);
    const demo = seededDemo();
    const schedule = await demo.t.query(api.publicStudio.schedule, {
      now: clock.now,
      slug: DEMO_STUDIO_HANDLE,
      weeks: 3,
    });
    const open = schedule!.days
      .flatMap((day) => day.sessions)
      .filter((session) => session.kind === "class" && session.availability === "open");
    // Visitors come after the seed.
    setClock(new Date(clock.now + 60_000).toISOString());
    const customer = bookingCustomer({ email: "eager@example.com" });
    for (const session of open.slice(0, DEMO_BOOKINGS_PER_EMAIL)) {
      await demo.t.mutation(api.booking.bookSession, { customer, sessionId: session._id });
    }
    const extra = open[DEMO_BOOKINGS_PER_EMAIL]!._id;
    expect(
      await errorCode(demo.t.mutation(api.booking.bookSession, { customer, sessionId: extra })),
    ).toBe("DEMO_LIMIT_REACHED");
    await demo.t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({ email: "someone.else@example.com" }),
      sessionId: extra,
    });
  });

  test("a demo studio no seed has registered yet still takes bookings", async () => {
    using clock = frozenClock(NOW);
    const demo = seededDemo();
    await demo.t.run(async (ctx) => {
      const seed = await ctx.db.query("demoSeeds").first();
      await ctx.db.delete("demoSeeds", seed!._id);
    });
    setClock(new Date(clock.now + 60_000).toISOString());
    const booked = await demo.t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({ email: "early@example.com" }),
      sessionId: (await openClass(demo, clock.now))._id,
    });
    expect(booked.studio.demo).toBe(true);
  });

  test("never mails anyone or charges: the demo's effects are no-ops, and nothing is scheduled", async () => {
    using clock = frozenClock(NOW);
    const demo = seededDemo();
    expect(bookingEffectsFor({ isDemo: true })).toBe(DEMO_BOOKING_EFFECTS);
    expect(bookingEffectsFor({ isDemo: false })).toBe(LIVE_BOOKING_EFFECTS);
    expect(DEMO_BOOKING_EFFECTS.payment).toStrictEqual({ method: "on_site", paidAt: null });
    expect(Object.isFrozen(DEMO_BOOKING_EFFECTS)).toBe(true);

    const scheduledBefore = await demo.t.run(
      async (ctx) => (await ctx.db.system.query("_scheduled_functions").collect()).length,
    );
    const session = await openClass(demo, clock.now);
    const booked = await demo.t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({}),
      sessionId: session._id,
    });
    await demo.t.mutation(api.booking.cancel, { token: booked.token });
    const scheduledAfter = await demo.t.run(
      async (ctx) => (await ctx.db.system.query("_scheduled_functions").collect()).length,
    );
    expect(scheduledAfter).toBe(scheduledBefore);
  });
});
