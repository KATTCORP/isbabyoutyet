// @vitest-environment jsdom
import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { HomeView } from "@/components/home/home-view";
import { COURSE_INFO } from "@/lib/course-info";
import { courseKindLabel } from "@/lib/course-format";
import { googleMapsUrl } from "@/lib/maps";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

async function renderHome(): Promise<Disposable> {
  const window = stubJsdomWindow();
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: createRootRoute({ component: () => <HomeView locale="sv" /> }),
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

describe("home page", () => {
  it("has one headline, and under it the two ways to book: email and Instagram", async () => {
    using _view = await renderHome();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section");
    expect(hero?.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
    expect(hero?.querySelector(`a[href="${INSTAGRAM_URL}"]`)).not.toBeNull();
  });

  it("describes every kind of course", async () => {
    using _view = await renderHome();

    for (const info of COURSE_INFO) {
      const course = document.querySelector(`#${info.kind}`);
      expect(course?.querySelector("h3")?.textContent).toBe(courseKindLabel(info.kind));
    }
  });

  it("books each course by an email that names it, or on Instagram", async () => {
    using _view = await renderHome();

    for (const info of COURSE_INFO) {
      const course = document.querySelector(`#${info.kind}`);
      const mail = course?.querySelector('a[href^="mailto:"]')?.getAttribute("href") ?? "";
      expect(mail.startsWith(`mailto:${CONTACT_EMAIL}?subject=`)).toBe(true);
      expect(decodeURIComponent(mail)).toContain(courseKindLabel(info.kind));
      expect(course?.querySelector(`a[href="${INSTAGRAM_URL}"]`)).not.toBeNull();
    }
  });

  it("only links to parts of the page that exist", async () => {
    using _view = await renderHome();

    const anchors = hrefs('a[href^="#"]');
    expect(anchors.length).toBeGreaterThan(0);
    expect(anchors.filter((anchor) => document.querySelector(anchor) === null)).toEqual([]);
  });

  it("has no booking links into the page and none to the design proposals", async () => {
    using _view = await renderHome();

    expect(hrefs('a[href^="#book-"]')).toEqual([]);
    expect(hrefs('a[href^="/designs"]')).toEqual([]);
  });

  it("links the gym's address to Google Maps, in a new tab", async () => {
    using _view = await renderHome();

    const links = document.querySelectorAll(`a[href="${googleMapsUrl(MALMO_MUAY_THAI)}"]`);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
  });
});
