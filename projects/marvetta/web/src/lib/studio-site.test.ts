import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import type {
  CourseBooking,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import { expect, test } from "vitest";

import {
  clampWeek,
  courseAction,
  groupOfferings,
  isLateBooking,
  isoWeek,
  scheduleWeekStart,
  sessionAction,
  studioColorScheme,
  upcomingSessions,
  weekDays,
} from "@/lib/studio-site";
import { publicOffering, publicSessionFixture, publicWorld } from "@/test/publicFixtures";
import { fakeId, FIXTURE_NOW, OFFERINGS, STOCKHOLM } from "@/test/studioFixtures";

type Booking = Pick<PublicStudio, "booking">;
const open: Booking = { booking: "open" };
const paused: Booking = { booking: "paused" };

test("what a session's button does", () => {
  const session = publicSessionFixture({});
  expect(sessionAction({ session, studio: open })).toBe("book");
  const demo: Booking = { booking: "demo" };
  expect(sessionAction({ session, studio: demo })).toBe("book");
  expect(sessionAction({ session, studio: paused })).toBe("paused");
  expect(
    sessionAction({ session: { ...session, availability: "cancelled" }, studio: paused }),
  ).toBe("cancelled");
  expect(sessionAction({ session: { ...session, availability: "started" }, studio: open })).toBe(
    "closed",
  );
  expect(sessionAction({ session: { ...session, kind: "course" }, studio: open })).toBe("closed");
  expect(
    sessionAction({
      session: { ...session, availability: "full", waitlistOpen: true },
      studio: open,
    }),
  ).toBe("waitlist");
  expect(sessionAction({ session: { ...session, availability: "full" }, studio: open })).toBe(
    "closed",
  );
});

test("what a course's button does", () => {
  const course: CourseBooking = {
    availability: "open",
    spotsLeft: 3,
    waitlistCount: 0,
    waitlistOpen: false,
  };
  expect(courseAction({ course, studio: open })).toBe("book");
  expect(courseAction({ course, studio: paused })).toBe("paused");
  expect(courseAction({ course: { ...course, availability: "cancelled" }, studio: open })).toBe(
    "cancelled",
  );
  expect(courseAction({ course: { ...course, availability: "started" }, studio: open })).toBe(
    "closed",
  );
  expect(
    courseAction({ course: { ...course, availability: "full", waitlistOpen: true }, studio: open }),
  ).toBe("waitlist");
  expect(courseAction({ course: { ...course, availability: "full" }, studio: open })).toBe(
    "closed",
  );
});

test("offerings group by kind: classes by weekday, courses by start", () => {
  const world = publicWorld();
  const later: Doc<"offerings"> = {
    ...OFFERINGS.intro,
    _id: fakeId<"offerings">("offering-later"),
  };
  world.offerings.push(later);
  const groups = groupOfferings(
    [OFFERINGS.women, OFFERINGS.pt, later, OFFERINGS.beginners, OFFERINGS.intro].map((offering) =>
      publicOffering(world, offering),
    ),
  );
  expect(groups.map((group) => group.kind)).toEqual(["class", "course", "pt"]);
  expect(groups[0]?.offerings.map((offering) => offering._id)).toEqual([
    OFFERINGS.beginners._id,
    OFFERINGS.women._id,
  ]);
  expect(groupOfferings([])).toEqual([]);
  // PT has no weekly rule; two slots keep the order they came in.
  const second: Doc<"offerings"> = { ...OFFERINGS.pt, _id: fakeId<"offerings">("offering-pt-2") };
  world.offerings.push(second);
  expect(
    groupOfferings(
      [OFFERINGS.pt, second].map((offering) => publicOffering(world, offering)),
    )[0]?.offerings.map((offering) => offering._id),
  ).toEqual([OFFERINGS.pt._id, second._id]);
});

test("upcoming cards skip what can't be booked and a course's sessions", () => {
  const days: Array<{ sessions: Array<PublicSession> }> = [
    {
      sessions: [
        publicSessionFixture({}),
        publicSessionFixture({ availability: "cancelled" }),
        publicSessionFixture({ kind: "course" }),
      ],
    },
  ];
  days.push({ sessions: [publicSessionFixture({ availability: "full", kind: "pt" })] });
  expect(upcomingSessions({ count: 5, days })).toHaveLength(2);
  expect(upcomingSessions({ count: 1, days })).toHaveLength(1);
});

test("schedule weeks run Monday to Sunday on the studio's clock", () => {
  expect(scheduleWeekStart({ now: FIXTURE_NOW, timeZone: STOCKHOLM, week: 0 })).toBe("2026-12-14");
  expect(scheduleWeekStart({ now: FIXTURE_NOW, timeZone: STOCKHOLM, week: 2 })).toBe("2026-12-28");
  const days = ["2026-12-13", "2026-12-14", "2026-12-20", "2026-12-21"].map((localDate) => ({
    localDate,
  }));
  expect(weekDays({ days, monday: "2026-12-14" }).map((day) => day.localDate)).toEqual([
    "2026-12-14",
    "2026-12-20",
  ]);
  expect([clampWeek(-1), clampWeek(2), clampWeek(12), clampWeek(1.5)]).toEqual([0, 2, 5, 0]);
  expect([isoWeek("2026-12-15"), isoWeek("2027-01-01"), isoWeek("2027-01-04")]).toEqual([
    51, 53, 1,
  ]);
});

test("a studio page paints in its theme's colour mode, whatever the visitor's OS says", () => {
  for (const theme of ["chalkboard", "stage"] as const) {
    expect(studioColorScheme(theme)).toBe("dark");
  }
  for (const theme of ["sunrise", "fightnight", "riso", "pool", "botanical"] as const) {
    expect(studioColorScheme(theme)).toBe("light");
  }
});

test("booking inside the cancellation window is a late booking", () => {
  const hour = 3_600_000;
  const firstStartsAt = FIXTURE_NOW + 30 * hour;
  expect(isLateBooking({ firstStartsAt, now: FIXTURE_NOW, windowHours: 24 })).toBe(false);
  expect(isLateBooking({ firstStartsAt, now: FIXTURE_NOW + 6 * hour, windowHours: 24 })).toBe(
    false,
  );
  expect(isLateBooking({ firstStartsAt, now: FIXTURE_NOW + 7 * hour, windowHours: 24 })).toBe(true);
  expect(isLateBooking({ firstStartsAt, now: FIXTURE_NOW, windowHours: 48 })).toBe(true);
});
