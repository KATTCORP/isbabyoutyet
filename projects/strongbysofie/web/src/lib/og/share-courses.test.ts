import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { describe, expect, it } from "vitest";

import type { ShareCardOptions } from "@/lib/og/share-courses";
import {
  courseShare,
  courseShareCard,
  homeShareCard,
  homeShareImage,
  shareCourse,
  shareImageLocale,
  shareImageVersion,
  upcomingCourses,
} from "@/lib/og/share-courses";

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`no placeholder ${slug}`);
  }
  return course;
}

/** Open, 19 Jan 2027, tue & thu 10:00, 6 weeks. */
const MAMMA = placeholder("mammatraning-var-2027");
/** Open, 17 Jan 2027, sun 10:30, 12 weeks. */
const WOMEN = placeholder("tjejtraning-var-2027");
/** Full, 10 Nov 2026, tue & thu, 6 weeks: over after 17 Dec 2026. */
const AUTUMN = placeholder("mammatraning-host-2026");

const SINGLE = {
  ...WOMEN,
  id: "single",
  sessions: [
    { endTime: "19:15", id: "tue", note: null, spotsLeft: 10, startTime: "18:00", weekday: 2 },
  ],
  slug: "mellandagspass-2026",
  startDate: "2026-12-29",
  title: { en: "Between-the-holidays class 🎄", sv: "Mellandagspass 🎄" },
  weeks: 1,
} as const satisfies PublicCourse;

function variant(course: PublicCourse, id: string): PublicCourse {
  return { ...course, id, slug: `${course.slug}-${id}` };
}

const BEFORE_AUTUMN_ENDS = {
  locale: "sv",
  today: "2026-12-01",
} as const satisfies ShareCardOptions;

describe("which courses the home page's image lists", () => {
  it("lists open and full courses that aren't over, earliest start first as they come", () => {
    const closed = {
      ...variant(MAMMA, "closed"),
      status: "closed",
    } as const satisfies PublicCourse;

    expect(
      upcomingCourses([AUTUMN, WOMEN, MAMMA, closed], "2026-12-01").map((course) => course.id),
    ).toEqual([AUTUMN.id, WOMEN.id, MAMMA.id]);
    // The autumn round's last class was on 17 December.
    expect(
      upcomingCourses([AUTUMN, WOMEN, MAMMA], "2026-12-18").map((course) => course.id),
    ).toEqual([WOMEN.id, MAMMA.id]);
  });

  it("names three and counts the rest", () => {
    const five = [AUTUMN, WOMEN, MAMMA, variant(MAMMA, "b"), variant(WOMEN, "c")];
    const card = homeShareCard(five, BEFORE_AUTUMN_ENDS);

    expect(card.courses.map((course) => course.title)).toEqual([
      "Mammaträning höst",
      "Tjejpasset vår",
      "Mammaträning vår",
    ]);
    expect(card.more).toBe(2);
  });

  it("has nothing to list once every course is over, for the brand card", () => {
    expect(homeShareCard([AUTUMN], { locale: "sv", today: "2027-01-01" })).toEqual({
      courses: [],
      locale: "sv",
      more: 0,
    });
  });
});

describe("a course as an image says it", () => {
  it("in Swedish: title, kind, days and time, start and weeks", () => {
    expect(shareCourse(MAMMA, "sv")).toEqual({
      full: null,
      kind: "mammatraning",
      kindLabel: "Mammaträning",
      start: "Start 19 jan. · 6 veckor",
      title: "Mammaträning vår",
      when: "tis & tors 10:00",
    });
  });

  it("in English", () => {
    expect(shareCourse(WOMEN, "en")).toMatchObject({
      kindLabel: "Women's class",
      start: "Starts 17 Jan · 12 weeks",
      title: "Women's muay thai, spring",
      when: "Sun 10:30",
    });
  });

  it("says full for a full course, and for an open one with no place left on any day", () => {
    const soldOut = {
      ...MAMMA,
      sessions: MAMMA.sessions.map((session) => ({ ...session, spotsLeft: 0 })),
    } as const satisfies PublicCourse;

    expect(shareCourse(AUTUMN, "sv").full).toBe("Fullbokad");
    expect(shareCourse(soldOut, "en").full).toBe("Fully booked");
    // One day full, the other not: still bookable.
    expect(shareCourse(MAMMA, "sv").full).toBeNull();
  });

  it("names a single class by its date, and leaves out what its fonts can't draw", () => {
    expect(shareCourse(SINGLE, "sv")).toMatchObject({
      start: "Enstaka pass",
      title: "Mellandagspass",
      when: "tis 29 dec. 18:00–19:15",
    });
  });

  it("gives a course's own image its lowest price, and says a round is over once it is", () => {
    expect(courseShareCard(MAMMA, BEFORE_AUTUMN_ENDS).price).toBe("från 960\u00A0kr");
    // Only one price: nothing to go up from.
    expect(courseShareCard(WOMEN, BEFORE_AUTUMN_ENDS).price).toBe("1\u00A0299\u00A0kr");
    expect(courseShareCard(AUTUMN, { locale: "sv", today: "2026-12-18" }).course.full).toBe(
      "Avslutad",
    );
  });
});

describe("the image's address", () => {
  it("is the same for the same picture, and new when what it shows changes", () => {
    const now = homeShareCard([MAMMA, WOMEN], BEFORE_AUTUMN_ENDS);
    const renamed = homeShareCard(
      [{ ...MAMMA, title: { en: "Postnatal", sv: "Mammaträning januari" } }, WOMEN],
      BEFORE_AUTUMN_ENDS,
    );
    const filled = homeShareCard([{ ...MAMMA, status: "full" }, WOMEN], BEFORE_AUTUMN_ENDS);
    const added = homeShareCard([MAMMA, WOMEN, SINGLE], BEFORE_AUTUMN_ENDS);

    expect(shareImageVersion(homeShareCard([MAMMA, WOMEN], BEFORE_AUTUMN_ENDS))).toBe(
      shareImageVersion(now),
    );
    const versions = [now, renamed, filled, added].map((card) => shareImageVersion(card));
    expect(new Set(versions).size).toBe(4);
    expect(shareImageVersion(now)).toMatch(/^sv-[0-9a-z]+$/);
  });

  it("names its language, which a bare `sv` does too", () => {
    const en = homeShareCard([MAMMA], { locale: "en", today: "2026-12-01" });

    expect(shareImageLocale(shareImageVersion(en))).toBe("en");
    expect(shareImageLocale("sv")).toBe("sv");
    expect(shareImageLocale("de-abc")).toBeNull();
    expect(shareImageLocale("sv-ABC")).toBeNull();
    expect(shareImageLocale("")).toBeNull();
  });

  it("is what the pages' tags name, with words for the picture", () => {
    expect(homeShareImage([MAMMA, WOMEN], BEFORE_AUTUMN_ENDS)).toEqual({
      alt: "Strong by Sofie: kommande kurser i Malmö, Mammaträning vår, Tjejpasset vår.",
      path: `/og/home/${shareImageVersion(homeShareCard([MAMMA, WOMEN], BEFORE_AUTUMN_ENDS))}`,
    });
    expect(homeShareImage([], BEFORE_AUTUMN_ENDS).alt).toMatch(/^Strong by Sofie: en grupp/);

    const share = courseShare(MAMMA, BEFORE_AUTUMN_ENDS);
    expect(share.image.path).toBe(
      `/og/course/mammatraning-var-2027/${shareImageVersion(courseShareCard(MAMMA, BEFORE_AUTUMN_ENDS))}`,
    );
    expect(share.image.alt).toBe(
      "Mammaträning vår med Strong by Sofie: tis & tors 10:00, Start 19 jan. · 6 veckor.",
    );
  });

  it("comes with a title and a description that leads with the facts", () => {
    expect(courseShare(MAMMA, BEFORE_AUTUMN_ENDS)).toMatchObject({
      description: `Tis & tors 10:00 · Start 19 jan. · 6 veckor · från 960\u00A0kr. ${MAMMA.summary.sv}`,
      title: "Mammaträning vår i Malmö · Strong by Sofie",
    });
    // Sofie's line breaks don't belong in a search result.
    const party = {
      ...SINGLE,
      summary: { en: "Come!", sv: "Sparka ut året! 🎉\nAlla välkomna, \n kom som du är." },
    } as const satisfies PublicCourse;
    expect(courseShare(party, BEFORE_AUTUMN_ENDS).description).toBe(
      "Tis 29 dec. 18:00–19:15 · Enstaka pass · 1\u00A0299\u00A0kr. Sparka ut året! 🎉 Alla välkomna, kom som du är.",
    );
    expect(courseShare(party, { locale: "en", today: "2026-12-01" })).toMatchObject({
      description: "Tue 29 Dec 18:00–19:15 · Single class · SEK\u00A01,299. Come!",
      title: "Between-the-holidays class 🎄 in Malmö · Strong by Sofie",
    });
  });

  it("doesn't name the city again when the course's own name has it", () => {
    const named = {
      ...MAMMA,
      title: { en: "Postnatal training Malmö", sv: "Mammaträning i malmö" },
    } as const satisfies PublicCourse;

    expect(courseShare(named, BEFORE_AUTUMN_ENDS).title).toBe(
      "Mammaträning i malmö · Strong by Sofie",
    );
  });

  it("says a course is full, or over, instead of its price", () => {
    expect(courseShare(AUTUMN, BEFORE_AUTUMN_ENDS).description).toContain(
      "Start 10 nov. · 6 veckor · Fullbokad. Årets",
    );
    expect(courseShare(AUTUMN, { locale: "sv", today: "2026-12-18" }).description).toContain(
      " · Avslutad. Årets",
    );
  });
});
