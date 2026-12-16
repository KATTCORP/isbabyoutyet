// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { OfferingsView } from "@/components/manage/offerings/offerings-view";
import type { OfferingRow, OfferingsShow } from "@/components/manage/offerings/offerings-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import {
  fixtureAt,
  FIXTURE_NOW,
  OFFERINGS,
  offeringDoc,
  STOCKHOLM,
  STUDIO_ID,
} from "@/test/studioFixtures";

function renderOfferings(opts: { rows: Array<OfferingRow>; show: OfferingsShow }) {
  return renderWithRouter(
    <OfferingsView
      currency="SEK"
      now={FIXTURE_NOW}
      rows={opts.rows}
      show={opts.show}
      sides={["sv", "en"]}
      studioId={STUDIO_ID}
      timeZone={STOCKHOLM}
    />,
  );
}

test("a studio without offerings picks what clients book first", async () => {
  using _view = await renderOfferings({ rows: [], show: "current" });

  expect(screen.getByRole("heading", { name: m.offerings_empty_title() })).toBeTruthy();
  for (const label of [m.offerings_new_class(), m.offerings_new_course(), m.offerings_new_pt()]) {
    expect(screen.getByRole("link", { name: new RegExp(label) }).getAttribute("href")).toMatch(
      /\/offerings\/new\/(class|course|pt)$/,
    );
  }
});

test("cards say when each offering runs, what it costs and which language is missing", async () => {
  using _view = await renderOfferings({
    rows: [
      { nextStartsAt: null, offering: OFFERINGS.beginners },
      {
        nextStartsAt: fixtureAt({ days: 1, time: "19:00" }),
        offering: offeringDoc("intro", { title: { en: "Intro course", sv: "" } }),
      },
      { nextStartsAt: fixtureAt({ days: 400, time: "07:00" }), offering: OFFERINGS.pt },
      {
        nextStartsAt: null,
        offering: offeringDoc("pt", {
          _id: OFFERINGS.draft._id,
          status: "draft",
          summary: { en: "", sv: "" },
          title: { en: "", sv: "Parträning" },
        }),
      },
    ],
    show: "current",
  });

  const beginners = screen.getByRole("link", { name: /Muay Thai for beginners/ });
  expect(within(beginners).getByText("Every Tuesday at 18:30")).toBeTruthy();
  expect(within(beginners).getByText("SEK 200 per session")).toBeTruthy();
  const course = screen.getByRole("link", { name: /Intro course/ });
  expect(within(course).getByText("SEK 1,200 for the course")).toBeTruthy();
  expect(
    within(course).getByText(m.offering_next_course({ day: "16 Dec", time: "19:00" })),
  ).toBeTruthy();
  expect(within(course).getByText(m.offering_missing_sv())).toBeTruthy();
  const pt = screen.getByRole("link", { name: /Personal training with Elin/ });
  expect(
    within(pt).getByText(m.offering_next_slot({ day: "19 Jan 2028", time: "07:00" })),
  ).toBeTruthy();
  const draft = screen.getByRole("link", { name: /Parträning/ });
  expect(within(draft).getByText(m.offering_no_dates())).toBeTruthy();
  expect(within(draft).getByText(m.offering_missing_en())).toBeTruthy();
  expect(within(draft).getByText(m.offering_status_draft())).toBeTruthy();
});

test("an empty archive says what it is for", async () => {
  using _view = await renderOfferings({
    rows: [{ nextStartsAt: null, offering: OFFERINGS.beginners }],
    show: "archived",
  });

  expect(screen.getByText(m.offerings_archive_empty())).toBeTruthy();
  expect(screen.queryByText("Muay Thai for beginners")).toBeNull();
  expect(screen.getByRole("link", { name: /Archived/ }).getAttribute("aria-current")).toBe("page");
});
