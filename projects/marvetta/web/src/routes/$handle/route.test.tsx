// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { answerPublicStudio, hannahWorld, publicWorld } from "@/test/publicFixtures";
import type { PublicWorld } from "@/test/publicFixtures";
import { localeCookieResource, renderApp } from "@/test/renderApp";
import { fixedClockResource, studioDoc } from "@/test/studioFixtures";

/** A visitor (signed out) and the public side of the fixture studio. */
function visitorSession(world: PublicWorld = publicWorld()) {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  answerPublicStudio(session, world);
  return session;
}

const sv = { locale: "sv" } as const satisfies { locale: Locale };
const en = { locale: "en-GB" } as const satisfies { locale: Locale };

function metaContent(selector: string) {
  return document.head.querySelector(selector)?.getAttribute("content") ?? null;
}

test("the home page renders in the studio's language, themed, with every section", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using _app = await renderApp({ initialEntry: "/kraftmuaythai", session });

  expect(screen.getByRole("heading", { level: 1, name: "Kraft Muay Thai" })).toBeTruthy();
  expect(document.documentElement.lang).toBe("sv");
  expect(document.body.dataset["studioTheme"]).toBe("fightnight");
  expect(document.body.dataset["accent"]).toBe("clay");
  // The theme's tokens ride along on <body>, so portalled dialogs wear them too.
  expect(document.body.dataset["motif"]).toBe("fightbill");
  expect(document.body.style.getPropertyValue("--site-font-display")).toContain("Anton");
  expect(screen.getByText("Thaiboxning på Södermalm")).toBeTruthy();

  const next = screen.getByRole("region", { name: m.site_next_title({}, sv) });
  // Today's 18:30 beginners class, then the full women's class with its queue.
  expect(within(next).getAllByRole("article").length).toBeGreaterThan(1);
  expect(within(next).getAllByText("Muay Thai nybörjare").length).toBeGreaterThan(0);
  expect(within(next).getAllByRole("link", { name: m.site_join_waitlist({}, sv) })).toHaveLength(1);

  const offerings = screen.getByRole("region", { name: m.site_offerings_title({}, sv) });
  expect(within(offerings).getByRole("heading", { name: m.site_kind_course({}, sv) })).toBeTruthy();
  expect(within(offerings).getByRole("heading", { name: m.site_kind_pt({}, sv) })).toBeTruthy();
  expect(within(offerings).queryByText("Muay Thai för barn")).toBeNull();

  expect(screen.getByText("Elin har tränat thaiboxning i tolv år.")).toBeTruthy();
  expect(screen.getByText("Veckans bästa timme.")).toBeTruthy();
  expect(screen.getByText("Behöver jag handskar?")).toBeTruthy();
  expect(screen.getByText("Ner för trappan på gården.")).toBeTruthy();
  expect(
    screen.getByRole("link", { name: m.site_contact_instagram({ handle: "kraftmuaythai" }, sv) }),
  ).toBeTruthy();

  await vi.waitFor(() => {
    expect(document.title).toBe("Kraft Muay Thai · Thaiboxning på Södermalm");
  });
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://marvetta.com/kraftmuaythai",
  );
  expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  expect(metaContent('meta[property="og:url"]')).toBe("https://marvetta.com/kraftmuaythai");
  // Only the front page may be indexed for now, studio pages included.
  expect(metaContent('meta[name="robots"]')).toBe("noindex");
  const jsonLd = document.head.querySelector('script[type="application/ld+json"]')?.textContent;
  expect(JSON.parse(jsonLd ?? "{}")).toMatchObject({
    "@type": "SportsActivityLocation",
    name: "Kraft Muay Thai",
  });
});

test("a visitor's language choice wins over the studio's, and the switch changes it", async () => {
  using _clock = fixedClockResource();
  using _english = localeCookieResource("en-GB");
  await using session = visitorSession();
  await using _app = await renderApp({ initialEntry: "/kraftmuaythai", session });

  expect(document.documentElement.lang).toBe("en-GB");
  expect(screen.getByText("Thai boxing on Södermalm")).toBeTruthy();
  // Money in the studio's currency, written the visitor's way.
  expect(screen.getAllByText(/SEK\s?200 per session/).length).toBeGreaterThan(0);

  // The language already showing is no change at all.
  fireEvent.click(screen.getByRole("button", { name: m.site_language_en({}, en) }));
  expect(document.cookie).toContain("PARAGLIDE_LOCALE=en-GB");
  fireEvent.click(screen.getByRole("button", { name: m.site_language_sv({}, en) }));

  expect(await screen.findByText("Thaiboxning på Södermalm")).toBeTruthy();
  expect(document.cookie).toContain("PARAGLIDE_LOCALE=sv");
  expect(screen.getAllByText(/200\skr per pass/).length).toBeGreaterThan(0);
});

test("an unknown address is a 404, and an old handle moves to the studio's", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession();
  await using app = await renderApp({ initialEntry: "/nobody-here", session });

  expect(screen.getByRole("heading", { name: m.site_not_found_title() })).toBeTruthy();

  await app.router.navigate({ params: { handle: "elin-muaythai" }, to: "/$handle" });
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe("/kraftmuaythai");
  });
  expect(await screen.findByRole("heading", { level: 1, name: "Kraft Muay Thai" })).toBeTruthy();

  await app.router.navigate({
    params: { handle: "elin-muaythai" },
    search: { week: 1 },
    to: "/$handle/schedule",
  });
  await vi.waitFor(() => {
    expect(app.router.state.location.href).toBe("/kraftmuaythai/schedule?week=1");
  });
  await app.router.navigate({ params: { handle: "KraftMuayThai" }, to: "/$handle" });
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe("/kraftmuaythai");
  });
});

test("a young studio on its placeholder id: thinner, in English and pounds, kept out of search", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(hannahWorld());
  await using _app = await renderApp({ initialEntry: "/c-h4nn4p", session });

  expect(screen.getByRole("heading", { level: 1, name: "Hannah Price Pilates" })).toBeTruthy();
  expect(document.body.dataset["studioTheme"]).toBe("sunrise");
  expect(screen.getAllByText(/£18 per session/).length).toBeGreaterThan(0);
  expect(screen.queryByRole("region", { name: m.site_testimonials_title({}, en) })).toBeNull();
  expect(screen.queryByRole("region", { name: m.site_faq_title({}, en) })).toBeNull();
  await vi.waitFor(() => {
    expect(metaContent('meta[name="robots"]')).toBe("noindex, nofollow");
  });
});

test("paused booking says so, and paused sessions can't be booked", async () => {
  using _clock = fixedClockResource();
  const world = publicWorld({ studio: studioDoc({ bookingState: "paused" }) });
  await using session = visitorSession(world);
  await using _app = await renderApp({ initialEntry: "/kraftmuaythai", session });

  expect(screen.getByText(m.site_banner_paused_title({}, sv))).toBeTruthy();
  expect(screen.queryAllByRole("link", { name: m.site_book({}, sv) })).toHaveLength(0);
  expect(screen.getAllByText(m.site_booking_paused({}, sv)).length).toBeGreaterThan(0);
});

test("the demo studio says it's a demo", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(publicWorld({ studio: studioDoc({ isDemo: true }) }));
  await using _app = await renderApp({ initialEntry: "/kraftmuaythai", session });

  expect(screen.getByText(m.site_banner_demo_title({}, sv))).toBeTruthy();
  expect(screen.getAllByRole("link", { name: m.site_book({}, sv) }).length).toBeGreaterThan(0);
});

test("an English-only studio stays in English, chrome included, with no language switch", async () => {
  using _clock = fixedClockResource();
  // A visitor who picked Swedish elsewhere on the site.
  using _swedish = localeCookieResource("sv");
  await using session = visitorSession(hannahWorld());
  await using _app = await renderApp({ initialEntry: "/c-h4nn4p", session });

  expect(document.documentElement.lang).toBe("en-GB");
  expect(screen.getAllByText(/£18 per session/).length).toBeGreaterThan(0);
  expect(screen.queryByRole("group", { name: m.site_language_label({}, en) })).toBeNull();
  expect(screen.queryByRole("button", { name: m.site_language_sv({}, en) })).toBeNull();
});

test("a bilingual studio offers the switch, and a studio page is never in OS dark mode", async () => {
  using _clock = fixedClockResource();
  using _english = localeCookieResource("en-GB");
  await using session = visitorSession();
  await using _app = await renderApp({ initialEntry: "/kraftmuaythai", session });

  expect(screen.getByRole("group", { name: m.site_language_label({}, en) })).toBeTruthy();
  // Kraft's bold theme paints light whatever the visitor's system prefers.
  expect(document.documentElement.classList.contains("dark")).toBe(false);
});
