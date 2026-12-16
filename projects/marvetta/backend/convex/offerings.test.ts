import { currentTheme } from "../src/studioOptions";
import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  coachWithStudio,
  errorCode,
  frozenClock,
  offeringInput,
  setClock,
  setupBackend,
} from "./test.setup";
import type { CoachStudio, TestBackend } from "./test.setup";

/** Tuesday 16 March 2027, 10:00 in Stockholm: twelve days before the clocks go forward. */
const TUESDAY = "2027-03-16T09:00:00.000Z";

const tuesdayClass = offeringInput({
  title: { en: "Muay Thai for beginners", sv: "Muay Thai nybörjare" },
  weekly: { startLocal: "18:30", weekday: 2 },
});

type PublishedClass = CoachStudio & {
  offeringId: Id<"offerings">;
  published: { sessionsCreated: number };
};

async function publishedClass(t: TestBackend): Promise<PublishedClass> {
  const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
  const offeringId = await elin.coach.mutation(api.offerings.create, {
    kind: "class",
    offering: tuesdayClass,
    studioId: elin.studioId,
  });
  const published = await elin.coach.mutation(api.offerings.publish, {
    offeringId,
    studioId: elin.studioId,
  });
  return { ...elin, offeringId, published };
}

describe("weekly classes", () => {
  test("publishing expands twelve weeks ahead at 18:30 local, across the March switch", async () => {
    using clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await publishedClass(t);

    expect(elin.published.sessionsCreated).toBe(13);
    const { offering, sessions } = await elin.coach.query(api.offerings.get, {
      now: clock.now,
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    expect(offering).toMatchObject({ scheduledThrough: "2027-06-08", status: "published" });
    expect(sessions.map((session) => session.localDate).slice(0, 3)).toStrictEqual([
      "2027-03-16",
      "2027-03-23",
      "2027-03-30",
    ]);
    expect(
      sessions.slice(0, 3).map((session) => new Date(session.startsAt).toISOString()),
    ).toStrictEqual([
      "2027-03-16T17:30:00.000Z",
      "2027-03-23T17:30:00.000Z",
      "2027-03-30T16:30:00.000Z",
    ]);
    expect(sessions.every((session) => session.timeZone === "Europe/Stockholm")).toBe(true);
    expect(sessions.every((session) => session.endsAt - session.startsAt === 3_600_000)).toBe(true);
  });

  test("the cron tops the schedule up as time passes, without duplicates", async () => {
    using _clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await publishedClass(t);

    expect(
      await t.mutation(internal.sessionGeneration.expandStudio, { studioId: elin.studioId }),
    ).toBe(0);
    const later = setClock("2027-04-06T09:00:00.000Z");
    expect(
      await t.mutation(internal.sessionGeneration.expandStudio, { studioId: elin.studioId }),
    ).toBe(3);
    const { sessions } = await elin.coach.query(api.offerings.get, {
      now: later,
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    expect(new Set(sessions.map((session) => session.localDate)).size).toBe(sessions.length);
    expect(sessions.at(-1)?.localDate).toBe("2027-06-29");
  });

  test("expandAll schedules one run per studio", async () => {
    using _clock = frozenClock(TUESDAY);
    const t = setupBackend();
    await coachWithStudio(t, { name: "A", subject: "a" });
    await coachWithStudio(t, { name: "B", subject: "b" });
    await t.mutation(internal.sessionGeneration.expandAll, { cursor: null });
    const scheduled = await t.run(
      async (ctx) => await ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(scheduled.map((job) => job.name)).toStrictEqual([
      "sessionGeneration:expandStudio",
      "sessionGeneration:expandStudio",
    ]);
    expect(
      await t.mutation(internal.sessionGeneration.expandStudio, {
        studioId: scheduled[0]!.args[0].studioId,
      }),
    ).toBe(0);
  });

  test("changing the day regenerates unbooked future sessions; capacity follows", async () => {
    using clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await publishedClass(t);
    const { sessions } = await elin.coach.query(api.offerings.get, {
      now: clock.now,
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    await t.mutation(api.booking.bookSession, {
      customer: { email: "sara@example.com", locale: "sv", marketingConsent: false, name: "Sara" },
      sessionId: sessions[1]!._id,
    });

    await elin.coach.mutation(api.offerings.update, {
      offering: { ...tuesdayClass, capacity: 14, weekly: { startLocal: "19:00", weekday: 4 } },
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });

    const after = await elin.coach.query(api.offerings.get, {
      now: clock.now,
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    // The booked Tuesday stays; every other session is now on Thursday at 19:00.
    expect(after.sessions.filter((session) => session.localDate === "2027-03-23")).toHaveLength(1);
    expect(after.sessions.filter((session) => session.localDate.endsWith("-18"))).toHaveLength(1);
    expect(after.sessions.every((session) => session.capacity === 14)).toBe(true);
    expect(after.offering.weekly).toStrictEqual({
      startLocal: "19:00",
      timeZone: "Europe/Stockholm",
      weekday: 4,
    });

    // A text-only edit keeps the schedule as it is.
    await elin.coach.mutation(api.offerings.update, {
      offering: {
        ...tuesdayClass,
        capacity: 14,
        title: { en: "Beginners", sv: "Nybörjare" },
        weekly: { startLocal: "19:00", weekday: 4 },
      },
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    const again = await elin.coach.query(api.offerings.get, {
      now: clock.now,
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    expect(again.sessions.map((session) => session._id)).toStrictEqual(
      after.sessions.map((session) => session._id),
    );
  });

  test("withdrawing removes unbooked future sessions; archiving keeps it off the page", async () => {
    using clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await publishedClass(t);
    const draft = await elin.coach.mutation(api.offerings.withdraw, {
      offeringId: elin.offeringId,
      status: "draft",
      studioId: elin.studioId,
    });
    expect(draft.sessionsRemoved).toBe(13);
    await elin.coach.mutation(api.offerings.publish, {
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    await elin.coach.mutation(api.offerings.withdraw, {
      offeringId: elin.offeringId,
      status: "archived",
      studioId: elin.studioId,
    });
    const rows = await elin.coach.query(api.offerings.list, {
      now: clock.now,
      studioId: elin.studioId,
    });
    expect(rows).toMatchObject([{ nextStartsAt: null, offering: { status: "archived" } }]);
    expect(
      await t.query(api.publicStudio.offering, { now: clock.now, offeringId: elin.offeringId }),
    ).toBeNull();
  });
});

describe("courses and PT", () => {
  test("dated sessions on the studio's clock; a course needs dates before publishing", async () => {
    using clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const course = await elin.coach.mutation(api.offerings.create, {
      kind: "course",
      offering: offeringInput({ priceOre: 160_000 }),
      studioId: elin.studioId,
    });
    expect(
      await errorCode(
        elin.coach.mutation(api.offerings.publish, { offeringId: course, studioId: elin.studioId }),
      ),
    ).toBe("INVALID_INPUT");

    const ids = await elin.coach.mutation(api.offerings.addSessions, {
      offeringId: course,
      sessions: [
        { localDate: "2027-03-24", location: null, startLocal: "10:00" },
        {
          localDate: "2027-03-31",
          location: {
            city: "Stockholm",
            directions: { en: "By the pond", sv: "Vid dammen" },
            postcode: "118 46",
            street: "Tantolunden",
            venueName: "Tantolunden",
          },
          startLocal: "10:00",
        },
      ],
      studioId: elin.studioId,
    });
    expect(ids).toHaveLength(2);
    expect(
      await elin.coach.mutation(api.offerings.publish, {
        offeringId: course,
        studioId: elin.studioId,
      }),
    ).toStrictEqual({
      sessionsCreated: 0,
    });
    const { sessions } = await elin.coach.query(api.offerings.get, {
      now: clock.now,
      offeringId: course,
      studioId: elin.studioId,
    });
    expect(sessions.map((session) => new Date(session.startsAt).toISOString())).toStrictEqual([
      "2027-03-24T09:00:00.000Z",
      "2027-03-31T08:00:00.000Z",
    ]);
    expect(sessions[1]?.location?.venueName).toBe("Tantolunden");

    for (const invalid of [
      [{ localDate: "2027-03-01", location: null, startLocal: "10:00" }],
      [{ localDate: "2027-02-30", location: null, startLocal: "10:00" }],
      [],
    ]) {
      expect(
        await errorCode(
          elin.coach.mutation(api.offerings.addSessions, {
            offeringId: course,
            sessions: invalid,
            studioId: elin.studioId,
          }),
        ),
      ).toBe("INVALID_INPUT");
    }
  });

  test("a class gets no dated sessions, and an unbooked session can be removed", async () => {
    using _clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await publishedClass(t);
    expect(
      await errorCode(
        elin.coach.mutation(api.offerings.addSessions, {
          offeringId: elin.offeringId,
          sessions: [{ localDate: "2027-03-25", location: null, startLocal: "10:00" }],
          studioId: elin.studioId,
        }),
      ),
    ).toBe("INVALID_INPUT");
    const pt = await elin.coach.mutation(api.offerings.create, {
      kind: "pt",
      offering: offeringInput({ capacity: 1, priceOre: 85_000 }),
      studioId: elin.studioId,
    });
    const [slot, booked] = await elin.coach.mutation(api.offerings.addSessions, {
      offeringId: pt,
      sessions: [
        { localDate: "2027-03-17", location: null, startLocal: "07:00" },
        { localDate: "2027-03-18", location: null, startLocal: "07:00" },
      ],
      studioId: elin.studioId,
    });
    await elin.coach.mutation(api.offerings.publish, { offeringId: pt, studioId: elin.studioId });
    await t.mutation(api.booking.bookSession, {
      customer: {
        email: "pt@example.com",
        locale: "en-GB",
        marketingConsent: false,
        name: "PT Client",
      },
      sessionId: booked!,
    });

    await elin.coach.mutation(api.offerings.removeSession, {
      sessionId: slot!,
      studioId: elin.studioId,
    });
    expect(
      await errorCode(
        elin.coach.mutation(api.offerings.removeSession, {
          sessionId: booked!,
          studioId: elin.studioId,
        }),
      ),
    ).toBe("SESSION_HAS_BOOKINGS");
  });

  test("a title is needed in one of the studio's languages, not in a hidden one", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const studioId = elin.studioId;
    const settings = (await elin.coach.query(api.studios.settings, { studioId })).studio;
    const offeringId = await elin.coach.mutation(api.offerings.create, {
      kind: "pt",
      offering: offeringInput({ title: { en: "", sv: "PT 60 min" } }),
      studioId,
    });
    // The studio stops writing Swedish: the Swedish-only title no longer counts.
    await elin.coach.mutation(api.studios.updateSettings, {
      settings: {
        about: settings.about,
        accent: settings.accent,
        cancellationWindowHours: settings.cancellationWindowHours,
        contact: settings.contact,
        currency: settings.currency,
        defaultLocale: "en-GB",
        languages: ["en-GB"],
        location: settings.location,
        name: settings.name,
        tagline: settings.tagline,
        theme: currentTheme(settings.theme),
        timeZone: settings.timeZone,
      },
      studioId,
    });
    expect(
      await errorCode(elin.coach.mutation(api.offerings.publish, { offeringId, studioId })),
    ).toBe("INVALID_INPUT");
    expect(
      await errorCode(
        elin.coach.mutation(api.offerings.create, {
          kind: "pt",
          offering: offeringInput({ title: { en: " ", sv: "Bara svenska" } }),
          studioId,
        }),
      ),
    ).toBe("INVALID_INPUT");
    // An English title is enough; the Swedish text stays stored, hidden.
    await elin.coach.mutation(api.offerings.update, {
      offering: offeringInput({ title: { en: "PT 60 min", sv: "PT 60 min" } }),
      offeringId,
      studioId,
    });
    expect(
      await elin.coach.mutation(api.offerings.publish, { offeringId, studioId }),
    ).toStrictEqual({ sessionsCreated: 0 });
  });

  test("the editor's input is checked per kind", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const bad = [
      { kind: "class", offering: offeringInput({}) },
      { kind: "class", offering: offeringInput({ weekly: { startLocal: "25:00", weekday: 2 } }) },
      { kind: "course", offering: offeringInput({ weekly: { startLocal: "10:00", weekday: 2 } }) },
      { kind: "pt", offering: offeringInput({ title: { en: " ", sv: "" } }) },
      { kind: "pt", offering: offeringInput({ priceOre: 12.5 }) },
      { kind: "pt", offering: offeringInput({ capacity: 0 }) },
      { kind: "pt", offering: offeringInput({ durationMinutes: 1 }) },
      { kind: "pt", offering: offeringInput({ tags: Array.from({ length: 11 }, () => "tag") }) },
      { kind: "pt", offering: offeringInput({ tags: ["x".repeat(31)] }) },
    ] as const;
    for (const args of bad) {
      expect(
        await errorCode(
          elin.coach.mutation(api.offerings.create, { ...args, studioId: elin.studioId }),
        ),
      ).toBe("INVALID_INPUT");
    }
  });

  test("withdrawing a course keeps its dates", async () => {
    using clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const course = await elin.coach.mutation(api.offerings.create, {
      kind: "course",
      offering: offeringInput({}),
      studioId: elin.studioId,
    });
    await elin.coach.mutation(api.offerings.addSessions, {
      offeringId: course,
      sessions: [{ localDate: "2027-03-24", location: null, startLocal: "10:00" }],
      studioId: elin.studioId,
    });
    expect(
      await elin.coach.mutation(api.offerings.withdraw, {
        offeringId: course,
        status: "archived",
        studioId: elin.studioId,
      }),
    ).toStrictEqual({ sessionsRemoved: 0 });
    const { sessions } = await elin.coach.query(api.offerings.get, {
      now: clock.now,
      offeringId: course,
      studioId: elin.studioId,
    });
    expect(sessions).toHaveLength(1);
  });
});

describe("republishing", () => {
  test("keeps booked sessions and skips a time that has passed today", async () => {
    using _clock = frozenClock(TUESDAY);
    const t = setupBackend();
    const elin = await publishedClass(t);
    const { sessions } = await elin.coach.query(api.offerings.get, {
      now: Date.now(),
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    await t.mutation(api.booking.bookSession, {
      customer: { email: "sara@example.com", locale: "sv", marketingConsent: false, name: "Sara" },
      sessionId: sessions[2]!._id,
    });
    await elin.coach.mutation(api.offerings.withdraw, {
      offeringId: elin.offeringId,
      status: "draft",
      studioId: elin.studioId,
    });

    // Tuesday evening, after today's 18:30 class.
    const evening = setClock("2027-03-16T19:00:00.000Z");
    const again = await elin.coach.mutation(api.offerings.publish, {
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    expect(again.sessionsCreated).toBe(11);
    const after = await elin.coach.query(api.offerings.get, {
      now: evening,
      offeringId: elin.offeringId,
      studioId: elin.studioId,
    });
    expect(after.sessions[0]?.localDate).toBe("2027-03-23");
    expect(after.sessions.filter((session) => session.localDate === "2027-03-30")).toHaveLength(1);
  });
});
