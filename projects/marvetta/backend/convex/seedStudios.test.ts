import { describe, expect, test } from "vitest";
import { api, components, internal } from "./_generated/api";
import { DEMO_STUDIO_HANDLE } from "../src/seedStudios/demoStudio";
import { DEMO_COACHES } from "../src/seedCredentials";
import { bookingCustomer, errorCode, frozenClock, setClock, setupBackend } from "./test.setup";
import type { TestBackend } from "./test.setup";

/** Tuesday 15 December 2026, 10:00 in Stockholm. */
const NOW = "2026-12-15T09:00:00.000Z";
const NOW_MS = Date.parse(NOW);
const WEEK = 7 * 86_400_000;

type TableCounts = Record<
  "bookings" | "customers" | "offerings" | "orders" | "sessions" | "studios" | "waitlistEntries",
  number
>;

async function tableCounts(t: TestBackend): Promise<TableCounts> {
  return await t.run(async (ctx) => ({
    bookings: (await ctx.db.query("bookings").collect()).length,
    customers: (await ctx.db.query("customers").collect()).length,
    offerings: (await ctx.db.query("offerings").collect()).length,
    orders: (await ctx.db.query("orders").collect()).length,
    sessions: (await ctx.db.query("sessions").collect()).length,
    studios: (await ctx.db.query("studios").collect()).length,
    waitlistEntries: (await ctx.db.query("waitlistEntries").collect()).length,
  }));
}

async function coachIdentity(t: TestBackend, email: string) {
  const user = await t.query(components.betterAuth.adapter.findOne, {
    model: "user",
    where: [{ field: "email", value: email }],
  });
  return t.withIdentity({ subject: String(user!._id) });
}

/**
 * The test coaches as bare Better Auth users: what the showcase seed needs
 * (an id per email), without hashing three passwords (`seed.test.ts` covers
 * the real sign-up).
 */
async function createCoachUsers(t: TestBackend) {
  for (const coach of DEMO_COACHES) {
    await t.mutation(components.betterAuth.adapter.create, {
      input: {
        data: {
          createdAt: 0,
          email: coach.email,
          emailVerified: true,
          name: coach.name,
          updatedAt: 0,
        },
        model: "user",
      },
    });
  }
}

/**
 * The test coaches' studios, seeded once for this file at `NOW` while it
 * loads (a big seed shouldn't count against one test's time limit). The
 * tests that share it only read.
 */
type Showcase = { first: { created: number; total: number }; t: TestBackend };

async function seedShowcaseAt(iso: string): Promise<Showcase> {
  using _clock = frozenClock(iso);
  const t = setupBackend();
  await createCoachUsers(t);
  const first = await t.action(internal.seed.seedShowcase, {});
  return { first, t };
}

const showcase = await seedShowcaseAt(NOW);

describe("the demo studio", () => {
  test("is seeded once, publicly readable, and can't be booked", async () => {
    using clock = frozenClock(NOW);
    const t = setupBackend();

    expect(await t.query(api.publicStudio.demo, {})).toBeNull();
    expect(await t.mutation(internal.seed.seedDemoStudio, {})).toStrictEqual({
      created: true,
      handle: DEMO_STUDIO_HANDLE,
    });
    const counts = await tableCounts(t);
    expect(await t.mutation(internal.seed.seedDemoStudio, {})).toMatchObject({ created: false });
    expect(await tableCounts(t)).toStrictEqual(counts);
    expect(counts).toMatchObject({ bookings: 0, customers: 0, orders: 0, studios: 1 });

    const demo = await t.query(api.publicStudio.demo, {});
    expect(demo).toMatchObject({
      kind: "studio",
      studio: {
        booking: "demo",
        currency: "SEK",
        languages: ["sv", "en-GB"],
        showcase: true,
        slug: DEMO_STUDIO_HANDLE,
      },
    });
    expect(demo?.offerings.map((offering) => offering.kind).toSorted()).toStrictEqual([
      "class",
      "class",
      "class",
      "class",
      "course",
    ]);
    expect(demo?.page.testimonials.length).toBeGreaterThan(0);

    const schedule = await t.query(api.publicStudio.schedule, {
      now: clock.now,
      slug: demo!.studio.slug,
      weeks: 2,
    });
    const sessions = schedule!.days.flatMap((day) => day.sessions);
    expect(sessions.length).toBeGreaterThan(6);
    // Seats look taken although the demo has no clients.
    expect(sessions.some((session) => session.spotsLeft < session.capacity)).toBe(true);
    expect(
      await errorCode(
        t.mutation(api.booking.bookSession, {
          customer: bookingCustomer({}),
          sessionId: sessions.find((session) => session.kind === "class")!._id,
        }),
      ),
    ).toBe("DEMO_STUDIO");
  });

  test("its course moves forward as time passes, and its copy is refreshed", async () => {
    using _clock = frozenClock(NOW);
    const t = setupBackend();
    await t.mutation(internal.seed.seedDemoStudio, {});
    const demo = (await t.query(api.publicStudio.demo, {}))!;
    const course = demo.offerings.find((offering) => offering.kind === "course")!;
    await t.run(async (ctx) => {
      await ctx.db.patch("studios", demo.studio._id, { isShowcase: undefined, name: "Edited" });
    });

    const later = setClock(new Date(Date.parse(NOW) + 4 * WEEK).toISOString());
    await t.mutation(internal.sessionGeneration.expandStudio, { studioId: demo.studio._id });
    const moved = await t.query(api.publicStudio.offering, { now: later, offeringId: course._id });
    expect(moved?.course?.availability).toBe("open");
    expect(moved!.offering.course!.firstStartsAt).toBeGreaterThan(later + WEEK);

    await t.mutation(internal.seed.seedDemoStudio, {});
    expect((await t.query(api.publicStudio.demo, {}))?.studio).toMatchObject({
      name: "Norrsken Studio",
      showcase: true,
    });
  });

  test("never overwrites a real studio that holds its handle", async () => {
    using _clock = frozenClock(NOW);
    const t = setupBackend();
    await t.mutation(internal.seed.seedDemoStudio, {});
    await t.run(async (ctx) => {
      const studio = await ctx.db.query("studios").first();
      await ctx.db.patch("studios", studio!._id, { isDemo: false });
    });
    await expect(t.mutation(internal.seed.seedDemoStudio, {})).rejects.toThrow(
      "Refusing to overwrite",
    );
    expect(await t.query(api.publicStudio.demo, {})).toBeNull();
  });
});

describe("the showcase studios", () => {
  test("need the test coaches first", async () => {
    using _clock = frozenClock(NOW);
    const t = setupBackend();
    await expect(t.action(internal.seed.seedShowcase, {})).rejects.toThrow(
      "run seed:seedDemoCoaches first",
    );
  });

  test("are seeded once: a second run changes nothing", async () => {
    const { first, t } = showcase;
    expect(first).toStrictEqual({ created: 2, total: 2 });
    const counts = await tableCounts(t);
    {
      using _clock = frozenClock(NOW);
      expect(await t.action(internal.seed.seedShowcase, {})).toStrictEqual({
        created: 0,
        total: 2,
      });
    }
    expect(await tableCounts(t)).toStrictEqual(counts);
  });

  test("Elin's Kraft Muay Thai: at its handle, with every kind of offering and booking", async () => {
    const { t } = showcase;
    const elin = await coachIdentity(t, "elin.andersson@example.com");
    const [kraft] = await elin.query(api.studios.mine, {});
    const studioId = kraft!.studio._id;
    expect(kraft).toMatchObject({
      slug: "kraftmuaythai",
      // Bilingual, Swedish first, in kronor.
      studio: {
        currency: "SEK",
        defaultLocale: "sv",
        feeBasisPoints: 0,
        languages: ["sv", "en-GB"],
      },
    });
    expect(await t.query(api.publicStudio.page, { slug: "elin-muaythai" })).toStrictEqual({
      handle: "kraftmuaythai",
      kind: "redirect",
    });
    const page = await t.query(api.publicStudio.page, { slug: "kraftmuaythai" });
    expect(page).toMatchObject({
      kind: "studio",
      studio: { contact: { instagram: "kraftmuaythai" }, showcase: true },
    });
    if (page?.kind !== "studio") {
      throw new Error("expected Kraft's page");
    }
    expect(page.page.faq.length).toBeGreaterThanOrEqual(6);
    expect(page.page.testimonials.length).toBeGreaterThanOrEqual(4);

    const offerings = await elin.query(api.offerings.list, { now: NOW_MS, studioId });
    expect(new Set(offerings.map((row) => row.offering.status))).toStrictEqual(
      new Set(["published", "draft", "archived"]),
    );
    expect(new Set(offerings.map((row) => row.offering.kind))).toStrictEqual(
      new Set(["class", "course", "pt"]),
    );

    const all = await t.run(async (ctx) => ({
      bookings: await ctx.db
        .query("bookings")
        .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
        .collect(),
      customers: await ctx.db
        .query("customers")
        .withIndex("by_studioId_and_name", (q) => q.eq("studioId", studioId))
        .collect(),
      orders: (await ctx.db.query("orders").collect()).filter(
        (order) => order.studioId === studioId,
      ),
      sessions: await ctx.db
        .query("sessions")
        .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
        .collect(),
    }));
    expect(new Set(all.bookings.map((booking) => booking.status))).toStrictEqual(
      new Set(["attended", "noShow", "cancelled", "confirmed"]),
    );
    expect(new Set(all.bookings.map((booking) => booking.cancelledBy))).toStrictEqual(
      new Set([null, "client", "coach"]),
    );
    expect(new Set(all.orders.map((order) => order.status))).toStrictEqual(
      new Set(["paid", "pending", "refunded", "partiallyRefunded"]),
    );
    expect(new Set(all.orders.map((order) => order.paymentMethod))).toStrictEqual(
      new Set(["card", "swish", "on_site"]),
    );
    expect(all.customers.length).toBeGreaterThanOrEqual(40);
    expect(new Set(all.customers.map((customer) => customer.locale))).toStrictEqual(
      new Set(["sv", "en-GB"]),
    );
    expect(all.customers.filter((customer) => customer.notes).length).toBeGreaterThanOrEqual(2);
    expect(all.customers.some((customer) => customer.marketingConsentAt !== null)).toBe(true);
    expect(
      all.customers.filter((customer) => customer.lifetimeValueOre > 0).length,
    ).toBeGreaterThan(30);

    // Ten weeks back and twelve ahead.
    const starts = all.sessions.map((session) => session.startsAt);
    expect(Math.min(...starts)).toBeLessThan(NOW_MS - 9 * WEEK);
    expect(Math.max(...starts)).toBeGreaterThan(NOW_MS + 11 * WEEK);
  });

  test("Kraft's sick day, full class, sold-out course and dashboard", async () => {
    const { t } = showcase;
    const elin = await coachIdentity(t, "elin.andersson@example.com");
    const studioId = (await elin.query(api.studios.mine, {}))[0]!.studio._id;
    const sessions = await t.run(
      async (ctx) =>
        await ctx.db
          .query("sessions")
          .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", studioId))
          .collect(),
    );

    // The sick day: cancelled, everyone refunded.
    const sickDay = sessions.find((session) => session.status === "cancelled");
    expect(sickDay).toMatchObject({ icsSequence: 1 });
    expect(sickDay?.cancelReason).toContain("sjuk");
    const sickRoster = await elin.query(api.schedule.session, {
      sessionId: sickDay!._id,
      studioId,
    });
    expect(sickRoster.roster.length).toBeGreaterThan(0);
    expect(sickRoster.roster.every((row) => row.booking.cancelledBy === "coach")).toBe(true);

    // A full class with three in the queue, and a sold-out course with three more.
    const queued = sessions.filter((session) => session.waitlistCount > 0);
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ waitlistCount: 3 });
    expect(queued[0]!.bookedCount).toBe(queued[0]!.capacity);
    const fullRoster = await elin.query(api.schedule.session, {
      sessionId: queued[0]!._id,
      studioId,
    });
    expect(fullRoster.waitlist.map((row) => row.entry.position)).toStrictEqual([1, 2, 3]);
    const page = await t.query(api.publicStudio.page, { slug: "kraftmuaythai" });
    const soldOutId =
      page?.kind === "studio"
        ? page.offerings.find(
            (offering) => offering.tags.includes("women") && offering.kind === "course",
          )?._id
        : undefined;
    const soldOut = await t.query(api.publicStudio.offering, {
      now: NOW_MS,
      offeringId: soldOutId!,
    });
    expect(soldOut?.course).toMatchObject({ availability: "full", spotsLeft: 0, waitlistCount: 3 });

    const stats = await elin.query(api.dashboard.stats, { now: NOW_MS, studioId });
    expect(stats.revenue.thisMonthOre).toBeGreaterThan(0);
    expect(stats.revenue.lastMonthOre).toBeGreaterThan(0);
    expect(stats.attendanceRate).toBeGreaterThan(0.8);
    expect(stats.attendanceRate).toBeLessThan(1);
    expect(stats.fillRate).toBeGreaterThan(0.4);
    expect(stats.bookingsThisWeek).toBeGreaterThan(10);
    expect(stats.newClientsThisMonth).toBeGreaterThan(0);
    expect(stats.today.length).toBeGreaterThan(0);

    // Busy days: several sessions on one date, in the coach's week and on the public schedule.
    const week = await elin.query(api.schedule.range, {
      from: NOW_MS - 2 * 86_400_000,
      studioId,
      to: NOW_MS + 5 * 86_400_000,
    });
    expect(week.some((day) => day.rows.length > 1)).toBe(true);
    const publicWeek = await t.query(api.publicStudio.schedule, {
      now: NOW_MS,
      slug: "kraftmuaythai",
      weeks: 2,
    });
    expect(publicWeek!.days.some((day) => day.sessions.length > 1)).toBe(true);
  });

  test("Hannah's new London studio and Åsa's empty account", async () => {
    const { t } = showcase;
    const hannah = await coachIdentity(t, "hannah.price@example.com");
    const [pilates] = await hannah.query(api.studios.mine, {});
    expect(pilates?.studio).toMatchObject({
      currency: "GBP",
      handle: null,
      // English only: no Swedish side to write, no language switch on the page.
      languages: ["en-GB"],
      timeZone: "Europe/London",
    });
    expect(pilates?.slug).toMatch(/^c-/);
    const bookings = await t.run(
      async (ctx) =>
        await ctx.db
          .query("bookings")
          .withIndex("by_studioId_and_startsAt", (q) => q.eq("studioId", pilates!.studio._id))
          .collect(),
    );
    expect(bookings.length).toBeGreaterThan(0);
    expect(bookings.length).toBeLessThan(20);
    const settings = await hannah.query(api.studios.settings, { studioId: pilates!.studio._id });
    expect(settings.page.testimonials).toStrictEqual([]);
    expect(settings.suggestedHandle).toBe("hannah-price-pilates");

    const asa = await coachIdentity(t, "asa.lindqvist-oberg@example.com");
    expect(await asa.query(api.studios.mine, {})).toStrictEqual([]);
  });

  test("each step skips what an earlier, interrupted run already did", async () => {
    using clock = frozenClock(NOW);
    const t = setupBackend();
    await createCoachUsers(t);
    const key = "hannahPricePilates";
    // Hannah already has another studio of her own; the seed adds hers beside it.
    const hannah = await coachIdentity(t, "hannah.price@example.com");
    await hannah.mutation(api.studios.create, {
      currency: "GBP",
      defaultLocale: "en-GB",
      languages: ["en-GB"],
      name: "Hannah's side project",
      timeZone: "Europe/London",
    });
    const first = await t.mutation(internal.seed.seedShowcaseStudio, { key, now: clock.now });
    expect(first.created).toBe(true);
    const bookings = (offeringKey: string) =>
      t.mutation(internal.seed.seedShowcaseBookings, {
        key,
        now: clock.now,
        offeringKey,
        studioId: first.studioId,
      });

    expect(await bookings("mat")).toBe(true);
    expect(await bookings("mat")).toBe(false);
    expect(await bookings("lunch")).toBe(false);
    // A studio seeded before a theme change gets the seed's look back.
    await t.run(async (ctx) => {
      await ctx.db.patch("studios", first.studioId, {
        accent: "ink",
        isShowcase: false,
        theme: "stage",
      });
    });
    expect(
      await t.mutation(internal.seed.seedShowcaseStudio, { key, now: clock.now }),
    ).toStrictEqual({
      created: false,
      studioId: first.studioId,
    });
    expect(
      await t.run(async (ctx) => {
        const studio = await ctx.db.get("studios", first.studioId);
        return { accent: studio?.accent, showcase: studio?.isShowcase, theme: studio?.theme };
      }),
    ).toStrictEqual({ accent: "rose", showcase: true, theme: "sunrise" });
    expect(
      await t.mutation(internal.seed.seedShowcaseScenarios, {
        key,
        now: clock.now,
        studioId: first.studioId,
      }),
    ).toBe(true);
    const customers = await t.run(async (ctx) => await ctx.db.query("customers").collect());
    expect(customers.some((customer) => customer.bookingCount > 0)).toBe(true);
  });
});
