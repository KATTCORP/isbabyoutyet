// @vitest-environment jsdom
import { MALMO_MUAY_THAI, PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen, within } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { HomeView } from "@/components/home/home-view";
import { googleMapsUrl } from "@/lib/maps";
import { reels } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { calendarPopovers } from "@/test/calendarPopover";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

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

/** The first screen: the section the page's one headline is in. */
function firstScreen() {
  const section = screen.getByRole("heading", { level: 1 }).closest("section");
  if (!section) {
    throw new Error("expected the headline in a section");
  }
  return section;
}

/** One class's block in "Så tränar vi", found by its name. */
function trainingClass(name: string) {
  const block = within(document.querySelector<HTMLElement>("#training") ?? document.body)
    .getByRole("heading", { level: 3, name })
    .closest("article");
  if (!block) {
    throw new Error(`expected a training block for ${name}`);
  }
  return block;
}

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`expected the placeholder course ${slug}`);
  }
  return course;
}

const SPRING = placeholder("mammatraning-var-2027");
const AUTUMN_FULL = placeholder("mammatraning-host-2026");
const FINISHED: PublicCourse = { ...AUTUMN_FULL, slug: "mammatraning-var-2026", status: "closed" };

/** A single class: one week, one session day. 29 December 2026 is a Tuesday. */
const SINGLE_CLASS: PublicCourse = {
  ...placeholder("tjejtraning-var-2027"),
  id: "single",
  sessions: [
    { endTime: "19:15", id: "tue", note: null, spotsLeft: 9, startTime: "18:00", weekday: 2 },
  ],
  slug: "mellandagspass-2026",
  spotsPerSession: 12,
  startDate: "2026-12-29",
  weeks: 1,
};

function card(course: PublicCourse) {
  const cards = document.querySelectorAll<HTMLElement>(`[id="book-${course.slug}"]`);
  expect(cards).toHaveLength(1);
  const [only] = cards;
  if (!only) {
    throw new Error(`expected a card for ${course.slug}`);
  }
  return only;
}

describe("the first screen", () => {
  it("has one logo at the top: the big one over the clip, none in the header", async () => {
    using _view = await renderHome([SPRING]);

    expect(
      within(screen.getByRole("banner")).queryByRole("img", { name: m.app_name() }),
    ).toBeNull();
    expect(within(firstScreen()).getAllByRole("img", { name: m.app_name() })).toHaveLength(1);
    // The header's copy, which only shrinks into the bar where CSS can animate it, is never read out.
    const [copy] = within(screen.getByRole("banner")).getAllByRole("img", {
      hidden: true,
      name: m.app_name(),
    });
    expect(copy?.closest("[aria-hidden='true']")).not.toBeNull();
    // The header keeps its "Boka nu" and the language switch.
    expect(
      within(screen.getByRole("banner")).getByRole("link", { name: m.home_book_now() }),
    ).toBeTruthy();
  });

  it("plays the clip behind the logo, its still and blurred colours under it, with nothing to press", async () => {
    using _view = await renderHome([]);

    const video = firstScreen().querySelector("video");
    expect(video?.getAttribute("poster")).toBe(reels.mammatraning.poster.src);
    expect(video?.autoplay).toBe(true);
    expect(firstScreen().querySelector("img")?.getAttribute("src")).toBe(
      reels.mammatraning.placeholder,
    );
    expect(within(firstScreen()).queryByRole("button")).toBeNull();
  });

  it("has the clip and the open courses together when there are courses", async () => {
    using _view = await renderHome([SPRING]);

    expect(firstScreen().querySelector("video")).not.toBeNull();
    expect(
      within(firstScreen()).getByRole("navigation", { name: m.quick_book_label() }),
    ).toBeTruthy();
  });
});

describe("how we train", () => {
  it("tells the two classes apart, each in its own words", async () => {
    using _view = await renderHome([]);

    const mamma = trainingClass(m.course_kind_mammatraning());
    const tjej = trainingClass(m.course_kind_tjejtraning());
    expect(mamma.textContent).toContain(m.training_body());
    expect(tjej.textContent).toContain(m.training_tjej_body());
    expect(tjej.textContent).not.toContain(m.training_body());
    expect(mamma.querySelector("img")).not.toBeNull();
    expect(tjej.querySelector("img")).not.toBeNull();
  });

  it("says, only for tjejpasset, that you come without your baby", async () => {
    using _view = await renderHome([]);

    expect(trainingClass(m.course_kind_tjejtraning()).textContent).toContain(
      m.training_tjej_no_babies(),
    );
    expect(trainingClass(m.course_kind_mammatraning()).textContent).not.toContain(
      m.training_tjej_no_babies(),
    );
  });

  it("links a class to its course when the page shows one, and otherwise nowhere", async () => {
    using _view = await renderHome([SPRING]);

    const name = m.training_course_cta();
    expect(
      within(trainingClass(m.course_kind_mammatraning()))
        .getByRole("link", { name })
        .getAttribute("href"),
    ).toBe(`#book-${SPRING.slug}`);
    expect(
      within(trainingClass(m.course_kind_tjejtraning())).queryByRole("link", { name }),
    ).toBeNull();
  });

  it("links no class anywhere when there is nothing to book", async () => {
    using _view = await renderHome([]);

    expect(
      within(document.querySelector<HTMLElement>("#training") ?? document.body).queryAllByRole(
        "link",
        { name: m.training_course_cta() },
      ),
    ).toEqual([]);
  });
});

describe("home page with nothing to book", () => {
  it("has one headline, and under it the two ways to book: email and Instagram", async () => {
    using _view = await renderHome([]);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section");
    expect(hero?.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
    expect(hero?.querySelector(`a[href="${INSTAGRAM_URL}"]`)).not.toBeNull();
  });

  it("only links to parts of the page that exist", async () => {
    using _view = await renderHome([]);

    const anchors = hrefs('a[href^="#"]');
    expect(anchors.length).toBeGreaterThan(0);
    expect(anchors.filter((anchor) => document.querySelector(anchor) === null)).toEqual([]);
  });

  it("has no booking links into the page and none to the design proposals", async () => {
    using _view = await renderHome([]);

    expect(hrefs('a[href^="#book-"]')).toEqual([]);
    expect(hrefs('a[href^="/book/"]')).toEqual([]);
    expect(hrefs('a[href^="/designs"]')).toEqual([]);
  });

  it("links the gym's address to Google Maps, in a new tab", async () => {
    using _view = await renderHome([]);

    const links = document.querySelectorAll(`a[href="${googleMapsUrl(MALMO_MUAY_THAI)}"]`);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
  });

  it("is the same page when the only courses are finished ones", async () => {
    using _view = await renderHome([FINISHED]);

    const hero = screen.getByRole("heading", { level: 1 }).closest("section");
    expect(hero?.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
    expect(document.querySelector("#courses")).toBeNull();
    expect(hrefs('a[href^="/book/"]')).toEqual([]);
  });
});

describe("home page with courses", () => {
  it("shows an open course once, with one link to its booking form on its card", async () => {
    using _view = await renderHome([SPRING]);

    // The card's "Boka" and the first screen's row: both to the same form.
    expect(new Set(hrefs('a[href^="/book/"]'))).toEqual(new Set([`/book/${SPRING.slug}`]));
    expect(document.querySelectorAll('#courses a[href^="/book/"]')).toHaveLength(1);
    const bookLink = within(card(SPRING)).getByRole("link", {
      name: m.course_book_label({ course: SPRING.title.sv }),
    });
    expect(bookLink.getAttribute("href")).toBe(`/book/${SPRING.slug}`);
  });

  it("puts each day of a course in a calendar from an icon beside it, open or full", async () => {
    using _view = await renderHome([SPRING, AUTUMN_FULL]);

    for (const course of [SPRING, AUTUMN_FULL]) {
      // One per session day, that day only: Google Kalender, then the .ics with just it.
      expect(calendarPopovers(card(course)).map((calendar) => calendar.hrefs)).toEqual(
        course.sessions.map((session) => [
          `/calendar/${course.slug}/google/${session.id}`,
          `/calendar/${course.slug}.ics?sessions=${session.id}`,
        ]),
      );
    }
    expect(calendarPopovers(card(SPRING))[0]?.button.getAttribute("aria-label")).toBe(
      m.calendar_add_day({ day: "tisdagar" }),
    );
    // Nothing links to Google directly: every link follows the course as it is now.
    expect(document.querySelector('a[href^="https://calendar.google.com"]')).toBeNull();
  });

  it("lists the open course in the first screen as a way straight to its booking form", async () => {
    using _view = await renderHome([SPRING, AUTUMN_FULL]);

    const quick = screen.getByRole("navigation", { name: m.quick_book_label() });
    const rows = within(quick).getAllByRole("link");
    expect(rows.map((link) => link.getAttribute("href"))).toEqual([`/book/${SPRING.slug}`]);
    expect(rows[0]?.textContent).toContain(m.course_book());
  });

  it("leads every other 'book' on the page to the courses section, which the header names", async () => {
    using _view = await renderHome([SPRING]);

    expect(screen.getByRole("link", { name: m.home_book_now() }).getAttribute("href")).toBe(
      "#courses",
    );
    expect(screen.getByRole("link", { name: m.nav_courses() }).getAttribute("href")).toBe(
      "#courses",
    );
    expect(hrefs(`a[href="mailto:${CONTACT_EMAIL}"]`).length).toBeGreaterThan(0);
    const anchors = hrefs('a[href^="#"]');
    expect(anchors.filter((anchor) => document.querySelector(anchor) === null)).toEqual([]);
    expect(anchors.filter((anchor) => anchor === "#courses").length).toBeGreaterThanOrEqual(4);
  });

  it("says how many places are left on each day", async () => {
    using _view = await renderHome([SPRING]);

    const spring = within(card(SPRING));
    expect(spring.getByText(m.course_spots_left({ left: 1, total: 8 }))).toBeTruthy();
    expect(spring.getByText(m.course_spots_left({ left: 5, total: 8 }))).toBeTruthy();
  });

  it("offers a full course a way to ask about a place instead of booking", async () => {
    using _view = await renderHome([SPRING, AUTUMN_FULL]);

    const full = within(card(AUTUMN_FULL));
    expect(full.queryByRole("link", { name: /^Boka/ })).toBeNull();
    expect(
      full
        .getByRole("link", {
          name: m.course_waitlist_label({ course: AUTUMN_FULL.title.sv }),
        })
        .getAttribute("href"),
    ).toMatch(/^mailto:/);
    expect(new Set(hrefs('a[href^="/book/"]'))).toEqual(new Set([`/book/${SPRING.slug}`]));
  });

  it("treats an open course whose every day is full as full", async () => {
    const soldOut: PublicCourse = {
      ...SPRING,
      sessions: SPRING.sessions.map((session) => ({ ...session, spotsLeft: 0 })),
    };
    using _view = await renderHome([soldOut]);

    expect(hrefs('a[href^="/book/"]')).toEqual([]);
    expect(hrefs('a[href^="#book-"]')).toEqual([]);
    expect(
      within(card(soldOut))
        .getByRole("link", { name: m.course_waitlist_label({ course: soldOut.title.sv }) })
        .getAttribute("href"),
    ).toMatch(/^mailto:/);
  });

  it("doesn't list finished courses", async () => {
    using _view = await renderHome([SPRING, FINISHED]);

    expect(document.querySelector(`[id="book-${FINISHED.slug}"]`)).toBeNull();
  });

  it("shows a single class by its date, not as a weekday and a number of weeks", async () => {
    using _view = await renderHome([SINGLE_CLASS]);

    const text = card(SINGLE_CLASS).textContent ?? "";
    expect(text).toContain("Tisdag 29 december 18:00–19:15");
    expect(text).not.toContain(m.course_weeks({ weeks: 1 }));
    expect(text).not.toContain("Tisdagar");
    // The price of a class, not of "once a week".
    expect(text).toContain("1\u00A0299\u00A0kr");
    expect(text).not.toContain(m.course_sessions_per_week_1());
    const quick = screen.getByRole("navigation", { name: m.quick_book_label() });
    expect(quick.textContent).toContain("29 dec");
    expect(quick.textContent).not.toContain(m.course_starts({ date: "" }).trim());
  });
  it("shows a cancelled class with the reason, and a cancelled single class as cancelled, not to book", async () => {
    const cancelledAt = Date.parse("2026-12-17T11:00:00Z");
    const spring: PublicCourse = {
      ...SPRING,
      cancelledClasses: [
        { cancelledAt, date: "2027-02-02", reason: "Jag är sjuk 🤒", sessionId: "tue" },
      ],
    };
    const single: PublicCourse = {
      ...SINGLE_CLASS,
      cancelledClasses: [
        { cancelledAt, date: "2026-12-29", reason: "Gymmet är stängt", sessionId: "tue" },
      ],
    };
    using _view = await renderHome([spring, single]);

    // A round goes on: the one class says it is off, and why.
    const springCard = card(spring);
    expect(springCard.textContent).toContain(
      m.course_class_cancelled({ class: "Tisdag 2 februari 10:00–11:00" }),
    );
    expect(springCard.textContent).toContain("Jag är sjuk 🤒");
    expect(
      within(springCard).getByRole("link", {
        name: m.course_book_label({ course: spring.title.sv }),
      }),
    ).toBeTruthy();
    // The single class is off altogether: no booking, no waiting list.
    const singleCard = card(single);
    expect(singleCard.textContent).toContain(m.course_status_cancelled());
    expect(singleCard.textContent).toContain("Gymmet är stängt");
    expect(
      within(singleCard).queryByRole("link", {
        name: m.course_book_label({ course: single.title.sv }),
      }),
    ).toBeNull();
    expect(
      within(singleCard).queryByRole("link", {
        name: m.course_waitlist_label({ course: single.title.sv }),
      }),
    ).toBeNull();
    // Nothing to put in a calendar: no menu. The round, with classes left, keeps its own.
    expect(singleCard.querySelector("[data-add-to-calendar]")).toBeNull();
    expect(springCard.querySelector("[data-add-to-calendar]")).not.toBeNull();
  });
});
