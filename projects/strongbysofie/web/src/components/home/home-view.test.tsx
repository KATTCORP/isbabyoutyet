// @vitest-environment jsdom
import { MALMO_MUAY_THAI, PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { CourseVenue, PublicCourse } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen, within } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { HomeView } from "@/components/home/home-view";
import { courseCalendarPath } from "@/lib/calendar";
import { googleMapsUrl } from "@/lib/maps";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

const STUDIO: CourseVenue = { address: "Testgatan 1", city: "Lund", name: "Studio Test" };

/** An open course somewhere other than the gym, so each address must link to its own venue. */
const ELSEWHERE: PublicCourse = {
  id: "elsewhere",
  kind: "tjejtraning",
  prices: [{ amountSek: 1000, sessionsPerWeek: 1 }],
  sessions: [{ endTime: "19:00", id: "wed", note: null, startTime: "18:00", weekday: 3 }],
  slug: "tjejtraning-lund-2027",
  startDate: "2027-02-03",
  status: "open",
  summary: { en: "In Lund.", sv: "I Lund." },
  title: { en: "Lund", sv: "Lund" },
  venue: STUDIO,
  weeks: 4,
};

const FINISHED: PublicCourse = { ...ELSEWHERE, id: "finished", slug: "finished", status: "closed" };

const COURSES: ReadonlyArray<PublicCourse> = [...PLACEHOLDER_COURSES, ELSEWHERE, FINISHED];
const CURRENT = COURSES.filter((course) => course.status !== "closed");
const OPEN = COURSES.filter((course) => course.status === "open");

async function renderHome(courses: ReadonlyArray<PublicCourse>): Promise<Disposable> {
  const window = stubJsdomWindow();
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: createRootRoute({ component: () => <HomeView courses={courses} locale="sv" /> }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return {
    [Symbol.dispose]() {
      cleanup();
      window[Symbol.dispose]();
    },
  };
}

function hrefs(selector: string) {
  return Array.from(document.querySelectorAll(selector), (link) => link.getAttribute("href") ?? "");
}

function brokenAnchors() {
  return hrefs('a[href^="#"]').filter((anchor) => document.querySelector(anchor) === null);
}

describe.each([
  ["no courses at all", []],
  ["only finished courses", [FINISHED]],
])("home page with %s", (_name, courses) => {
  it("has one headline, and under it the two ways to book: email and Instagram", async () => {
    using _view = await renderHome(courses);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section");
    expect(hero?.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
    expect(hero?.querySelector(`a[href="${INSTAGRAM_URL}"]`)).not.toBeNull();
  });

  it("shows no course list and only links to parts of the page that exist", async () => {
    using _view = await renderHome(courses);

    expect(document.querySelector("#courses")).toBeNull();
    expect(document.querySelector('[id^="book-"]')).toBeNull();
    expect(screen.queryByRole("navigation", { name: m.quick_book_label() })).toBeNull();
    expect(hrefs('a[href^="#"]').length).toBeGreaterThan(0);
    expect(brokenAnchors()).toEqual([]);
  });

  it("links the gym's address to Google Maps, in a new tab", async () => {
    using _view = await renderHome(courses);

    const links = document.querySelectorAll(`a[href="${googleMapsUrl(MALMO_MUAY_THAI)}"]`);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
  });
});

describe("home page with courses", () => {
  it("shows every open or full course once, and leaves finished ones out", async () => {
    using _view = await renderHome(COURSES);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(Array.from(document.querySelectorAll('[id^="book-"]'), (card) => card.id)).toEqual(
      CURRENT.map((course) => `book-${course.slug}`),
    );
    expect(brokenAnchors()).toEqual([]);
  });

  it("lists the open courses in the first screen, each a jump to its own block", async () => {
    using _view = await renderHome(COURSES);

    const list = screen.getByRole("navigation", { name: m.quick_book_label() });
    const rows = within(list)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    for (const course of OPEN.slice(0, 3)) {
      expect(rows).toContain(`#book-${course.slug}`);
    }
  });

  it("books an open course by an email that names it; a full one offers the waiting list", async () => {
    using _view = await renderHome(COURSES);

    for (const course of CURRENT) {
      const card = document.querySelector(`#book-${course.slug}`);
      const mails = Array.from(card?.querySelectorAll('a[href^="mailto:"]') ?? [], (link) =>
        decodeURIComponent(link.getAttribute("href") ?? ""),
      );
      expect(mails).toHaveLength(1);
      expect(mails[0]?.startsWith(`mailto:${CONTACT_EMAIL}?subject=`)).toBe(true);
      expect(mails[0]).toContain(course.title.sv);
    }
  });

  it("links each course's address to its own venue on Google Maps", async () => {
    using _view = await renderHome(COURSES);

    for (const course of CURRENT) {
      const card = document.querySelector(`#book-${course.slug}`);
      const link = card?.querySelector(`a[href="${googleMapsUrl(course.venue)}"]`);
      expect(link?.getAttribute("target")).toBe("_blank");
      expect(link?.getAttribute("rel")).toContain("noopener");
    }
  });

  it("offers every course's .ics file and a Google Calendar link per class day", async () => {
    using _view = await renderHome(COURSES);

    for (const course of CURRENT) {
      const ics = document.querySelector(`a[href="${courseCalendarPath(course)}"]`);
      const google = ics
        ?.closest("details")
        ?.querySelectorAll('a[href^="https://calendar.google.com/"]');
      expect(google?.length).toBe(course.sessions.length);
    }
  });
});
