// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { CourseVenue, PublicCourse } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";

import { CourseList } from "@/components/course-list";
import { BloomView } from "@/components/designs/bloom/bloom-view";
import { EditorialView } from "@/components/designs/editorial/editorial-view";
import { HejView } from "@/components/designs/hej/hej-view";
import { KineticView } from "@/components/designs/kinetic/kinetic-view";
import { NestView } from "@/components/designs/nest/nest-view";
import { NoirView } from "@/components/designs/noir/noir-view";
import { PosterView } from "@/components/designs/poster/poster-view";
import { StephView } from "@/components/designs/steph/steph-view";
import { WrapsView } from "@/components/designs/wraps/wraps-view";
import { ZineView } from "@/components/designs/zine/zine-view";
import { courseCalendarPath } from "@/lib/calendar";
import { googleMapsUrl } from "@/lib/maps";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

type CoursesView = ComponentType<{ courses: ReadonlyArray<PublicCourse>; locale: Locale }>;

const views: ReadonlyArray<[string, CoursesView]> = [
  ["bloom", BloomView],
  ["noir", NoirView],
  ["steph", StephView],
  ["nest", NestView],
  ["wraps", WrapsView],
  ["hej", HejView],
  ["poster", PosterView],
  ["zine", ZineView],
  ["editorial", EditorialView],
  ["kinetic", KineticView],
  ["home course list", CourseList],
];

const STUDIO: CourseVenue = { address: "Testgatan 1", city: "Lund", name: "Studio Test" };

/** The placeholders plus one course somewhere else, so each address must link to its own venue. */
const COURSES: ReadonlyArray<PublicCourse> = [
  ...PLACEHOLDER_COURSES,
  {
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
  },
];

async function renderView(View: CoursesView): Promise<Disposable> {
  const window = stubJsdomWindow();
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: createRootRoute({ component: () => <View courses={COURSES} locale="sv" /> }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findAllByText(COURSES[0]?.title.sv ?? "");
  return {
    [Symbol.dispose]() {
      cleanup();
      window[Symbol.dispose]();
    },
  };
}

/** Every text node on the page that mentions `text`. */
function textNodesWith(text: string) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const found: Array<Node> = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.includes(text)) {
      found.push(node);
    }
  }
  return found;
}

describe.each(views)("%s", (_name, View) => {
  it("links every venue address to that venue on Google Maps, in a new tab", async () => {
    using _view = await renderView(View);

    for (const venue of [PLACEHOLDER_COURSES[0]?.venue, STUDIO]) {
      if (!venue) {
        throw new Error("expected a venue");
      }
      const mentions = textNodesWith(venue.address).filter(
        // The venue blurb names the gym in a sentence; the design links it separately.
        (node) => node.textContent !== m.venue_body(),
      );
      expect(mentions.length).toBeGreaterThan(0);
      for (const mention of mentions) {
        const link = mention.parentElement?.closest("a");
        expect(link?.getAttribute("href")).toBe(googleMapsUrl(venue));
        expect(link?.getAttribute("target")).toBe("_blank");
        expect(link?.getAttribute("rel")).toContain("noopener");
      }
    }
  });

  it("offers every course's .ics file and a Google Calendar link per session day", async () => {
    using _view = await renderView(View);

    for (const course of COURSES) {
      const ics = document.querySelectorAll(`a[href="${courseCalendarPath(course)}"]`);
      expect(ics.length).toBeGreaterThan(0);
      const details = ics[0]?.closest("details");
      const google = details?.querySelectorAll('a[href^="https://calendar.google.com/"]');
      expect(google?.length).toBe(course.sessions.length);
    }
  });
});
