import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse, PublicCourseSession } from "@strongbysofie/backend/src/courses";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { courseStructuredData, homeStructuredData } from "@/lib/structured-data";
import type { HeadScript } from "@/lib/structured-data";

const ORIGIN = "https://example.test";

const graphSchema = z.object({
  "@context": z.literal("https://schema.org"),
  "@graph": z.array(
    z.looseObject({ "@type": z.union([z.string(), z.array(z.string())]).transform(String) }),
  ),
});

/** The script's nodes by type, read back the way a crawler would. */
function nodes(script: HeadScript) {
  expect(script.type).toBe("application/ld+json");
  const graph = graphSchema.parse(JSON.parse(script.children))["@graph"];
  return new Map(graph.map((node) => [node["@type"], node]));
}

function courseNodes(course: PublicCourse) {
  return nodes(
    courseStructuredData({
      course,
      imagePath: "/og/course/x/sv-abc",
      locale: "sv",
      origin: ORIGIN,
      path: `/book/${course.slug}`,
    }),
  );
}

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`no placeholder ${slug}`);
  }
  return course;
}

/** Tue (1 place left) & Thu (5), from 19 Jan 2027, 6 weeks, 960 or 1650 kr. */
const ROUND = placeholder("mammatraning-var-2027");

const EVENING = {
  endTime: "19:15",
  id: "tue",
  note: null,
  spotsLeft: 10,
  startTime: "18:00",
  weekday: 2,
} as const satisfies PublicCourseSession;

const SINGLE = {
  ...ROUND,
  prices: [{ amountSek: 150, sessionsPerWeek: 1 }],
  sessions: [EVENING],
  slug: "mellandagspass-2026",
  startDate: "2026-12-29",
  summary: { en: "Come!", sv: "Kom!\nAlla är välkomna </script>" },
  title: { en: "Holiday class", sv: "Mellandagspass" },
  weeks: 1,
} as const satisfies PublicCourse;

const ROUND_TYPE = "Event,CourseInstance";

describe("the home page's structured data", () => {
  it("is the site and Strong by Sofie, on this address", () => {
    const found = nodes(homeStructuredData(ORIGIN));

    expect([...found.keys()]).toEqual(["WebSite", "SportsActivityLocation"]);
    expect(found.get("SportsActivityLocation")).toMatchObject({
      address: { addressLocality: "Malmö", streetAddress: "Barkgatan 9" },
      image: `${ORIGIN}/photos/og.jpg`,
      url: `${ORIGIN}/`,
    });
  });
});

describe("a course page's structured data", () => {
  it("is an event for a single class: when, where, what it costs and who holds it", () => {
    const found = courseNodes(SINGLE);
    const url = `${ORIGIN}/book/mellandagspass-2026`;

    expect([...found.keys()]).toEqual(["Event", "SportsActivityLocation", "BreadcrumbList"]);
    expect(found.get("Event")).toEqual({
      "@id": `${url}#event`,
      "@type": "Event",
      description: "Kom! Alla är välkomna </script>",
      endDate: "2026-12-29T19:15:00+01:00",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      image: [`${ORIGIN}/og/course/x/sv-abc`],
      location: {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressCountry: "SE",
          addressLocality: "Malmö",
          streetAddress: "Barkgatan 9",
        },
        name: "Malmö Muay Thai",
      },
      name: "Mellandagspass",
      offers: [
        {
          "@type": "Offer",
          availability: "https://schema.org/InStock",
          category: "Paid",
          price: 150,
          priceCurrency: "SEK",
          url,
        },
      ],
      organizer: { "@id": `${ORIGIN}/#business` },
      performer: {
        "@type": "Person",
        name: "Sofie",
        sameAs: "https://www.instagram.com/sofieostrom/",
      },
      startDate: "2026-12-29T18:00:00+01:00",
      url,
    });
    expect(found.get("SportsActivityLocation")?.["@id"]).toBe(`${ORIGIN}/#business`);
    expect(found.get("BreadcrumbList")).toMatchObject({
      itemListElement: [
        { item: `${ORIGIN}/`, name: "Strong by Sofie", position: 1 },
        { item: url, name: "Mellandagspass", position: 2 },
      ],
    });
  });

  it("is also a course for a round, with the round as its instance and every day's schedule", () => {
    const found = courseNodes(ROUND);
    const round = found.get(ROUND_TYPE);

    expect(found.get("Course")).toMatchObject({
      hasCourseInstance: { "@id": round?.["@id"] },
      name: "Mammaträning vår",
      provider: { "@id": `${ORIGIN}/#business` },
    });
    expect(round).toMatchObject({
      courseMode: "Onsite",
      // From the first Tuesday to the last Thursday.
      endDate: "2027-02-25T11:00:00+01:00",
      eventSchedule: [
        {
          byDay: "https://schema.org/Tuesday",
          endDate: "2027-02-23",
          endTime: "11:00:00",
          repeatCount: 6,
          repeatFrequency: "P1W",
          scheduleTimezone: "Europe/Stockholm",
          startDate: "2027-01-19",
          startTime: "10:00:00",
        },
        { byDay: "https://schema.org/Thursday", endDate: "2027-02-25", startDate: "2027-01-21" },
      ],
      offers: [
        { name: "1 gång i veckan", price: 960 },
        { name: "2 gånger i veckan", price: 1650 },
      ],
      startDate: "2027-01-19T10:00:00+01:00",
    });
  });

  it("names the prices of a single week by its days, on the one event", () => {
    const weekend = {
      ...SINGLE,
      prices: [
        { amountSek: 250, sessionsPerWeek: 1 },
        { amountSek: 395, sessionsPerWeek: 2 },
      ],
      sessions: [EVENING, { ...EVENING, id: "wed", weekday: 3 }],
    } as const satisfies PublicCourse;

    expect(courseNodes(weekend).get(ROUND_TYPE)).toMatchObject({
      offers: [
        { name: "1 dag", price: 250 },
        { name: "2 dagar", price: 395 },
      ],
    });
  });

  it("is a course for two days in one week too", () => {
    const kickstart = {
      ...SINGLE,
      sessions: [EVENING, { ...EVENING, id: "wed", weekday: 3 }],
    } as const satisfies PublicCourse;

    expect(courseNodes(kickstart).get(ROUND_TYPE)).toMatchObject({
      endDate: "2026-12-30T19:15:00+01:00",
      startDate: "2026-12-29T18:00:00+01:00",
    });
  });

  it("gives each date Stockholm's own offset, across a change of the clocks", () => {
    // The clocks go forward on 28 March 2027 and back on 31 October 2027.
    expect(
      courseNodes({ ...SINGLE, startDate: "2027-03-23", weeks: 2 }).get(ROUND_TYPE),
    ).toMatchObject({
      endDate: "2027-03-30T19:15:00+02:00",
      startDate: "2027-03-23T18:00:00+01:00",
    });
    expect(
      courseNodes({ ...SINGLE, startDate: "2027-10-26", weeks: 2 }).get(ROUND_TYPE),
    ).toMatchObject({
      endDate: "2027-11-02T19:15:00+01:00",
      startDate: "2027-10-26T18:00:00+02:00",
    });
  });

  it("offers only what can be booked, and never says how many places are left", () => {
    const availability = (course: PublicCourse) =>
      z
        .array(z.looseObject({ availability: z.string() }))
        .parse(courseNodes(course).get(ROUND_TYPE)?.["offers"])
        .map((offer) => offer.availability.replace("https://schema.org/", ""));
    const withPlaces = (tue: number, thu: number): PublicCourse => ({
      ...ROUND,
      sessions: ROUND.sessions.map((session, index) => ({
        ...session,
        spotsLeft: index === 0 ? tue : thu,
      })),
    });

    expect(availability(ROUND)).toEqual(["InStock", "InStock"]);
    // One day full: once a week can still be booked, twice can't.
    expect(availability(withPlaces(0, 5))).toEqual(["InStock", "SoldOut"]);
    expect(availability(withPlaces(0, 0))).toEqual(["SoldOut", "SoldOut"]);
    expect(availability({ ...ROUND, status: "full" })).toEqual(["SoldOut", "SoldOut"]);
    expect(availability({ ...ROUND, status: "closed" })).toEqual(["SoldOut", "SoldOut"]);
    expect(courseNodes(withPlaces(3, 4))).toEqual(courseNodes(withPlaces(4, 3)));
  });

  it("gives the English page its own addresses, about the same things", () => {
    const english = nodes(
      courseStructuredData({
        course: ROUND,
        imagePath: "/x",
        locale: "en",
        origin: ORIGIN,
        path: "/book/mammatraning-var-2027?lang=en",
      }),
    );
    const swedish = courseNodes(ROUND);
    const address = `${ORIGIN}/book/mammatraning-var-2027?lang=en`;

    expect(english.get(ROUND_TYPE)).toMatchObject({
      name: "Postnatal training, spring",
      offers: [{ url: address }, { url: address }],
      url: address,
    });
    expect(english.get("Course")?.["url"]).toBe(address);
    expect(english.get("BreadcrumbList")).toMatchObject({
      itemListElement: [{ item: `${ORIGIN}/?lang=en` }, { item: address }],
    });
    for (const type of [ROUND_TYPE, "Course", "SportsActivityLocation"]) {
      expect(english.get(type)?.["@id"]).toBe(swedish.get(type)?.["@id"]);
    }
  });

  it("never closes its own script tag", () => {
    expect(
      courseStructuredData({
        course: SINGLE,
        imagePath: "/x",
        locale: "sv",
        origin: ORIGIN,
        path: "/book/mellandagspass-2026",
      }).children,
    ).not.toContain("<");
  });
});
