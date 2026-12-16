// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { api } from "@marvetta/backend/convex/_generated/api";
import { expect, test, vi } from "vitest";

import { ACCENT_NAMES, THEME_NAMES } from "@/lib/theme-labels";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { answerPublicStudio, publicWorld, TOKEN } from "@/test/publicFixtures";
import type { PublicWorld } from "@/test/publicFixtures";
import { renderApp } from "@/test/renderApp";
import { fixedClockResource, OFFERINGS, SESSIONS, studioDoc } from "@/test/studioFixtures";

const sv = { locale: "sv" } as const satisfies { locale: Locale };

/** Kraft as the seed makes it on previews: a showcase studio. */
function showcaseWorld(): PublicWorld {
  return publicWorld({ studio: studioDoc({ isShowcase: true }) });
}

function visitorSession(world: PublicWorld) {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  answerPublicStudio(session, world);
  return session;
}

/** The theme and accent keys on `<body>`, as the server rendered them. */
type BodyLook = { accent: string | undefined; theme: string | undefined };

function bodyLook(): BodyLook {
  return { accent: document.body.dataset["accent"], theme: document.body.dataset["studioTheme"] };
}

function switcherPills() {
  return screen.queryAllByRole("button", { name: m.site_try_theme_open_label({}, sv) });
}

test("a showcase studio renders in the look its link asks for, from the first paint", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(showcaseWorld());
  await using _app = await renderApp({
    initialEntry: "/kraftmuaythai?theme=riso&accent=teal",
    session,
  });

  expect(screen.getByRole("heading", { level: 1, name: "Kraft Muay Thai" })).toBeTruthy();
  expect(bodyLook()).toStrictEqual({ accent: "teal", theme: "riso" });
  expect(document.body.dataset["motif"]).toBe("riso");
  // The page wears it too, not only <body>: the shell, and the zine's hero
  // instead of the fight bill's.
  expect(
    document.querySelector("main")?.closest('[data-studio-theme="riso"]:not(body)'),
  ).toBeTruthy();
  expect(document.querySelector("main .site-rays")).toBeNull();
});

test("unknown keys fall back to the studio's own look", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(showcaseWorld());
  await using _app = await renderApp({
    initialEntry: "/kraftmuaythai?theme=disco&accent=teal",
    session,
  });

  expect(bodyLook()).toStrictEqual({ accent: "teal", theme: "fightnight" });
});

test("a coach's own studio ignores the params and has no switcher", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(publicWorld());
  await using _app = await renderApp({
    initialEntry: "/kraftmuaythai?theme=riso&accent=teal",
    session,
  });

  expect(screen.getByRole("heading", { level: 1, name: "Kraft Muay Thai" })).toBeTruthy();
  expect(bodyLook()).toStrictEqual({ accent: "clay", theme: "fightnight" });
  expect(switcherPills()).toHaveLength(0);
});

test("the look stays on while browsing: home, schedule, offering", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(showcaseWorld());
  await using app = await renderApp({ initialEntry: "/kraftmuaythai?theme=pool", session });

  fireEvent.click(screen.getAllByRole("link", { name: m.site_nav_schedule({}, sv) })[0]!);
  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe("/kraftmuaythai/schedule");
  });
  expect(app.router.state.location.search).toEqual({ theme: "pool" });
  expect(bodyLook()).toStrictEqual({ accent: "clay", theme: "pool" });

  await app.router.navigate({
    params: { handle: "kraftmuaythai", offeringId: OFFERINGS.beginners._id },
    to: "/$handle/$offeringId",
  });
  await vi.waitFor(() => {
    expect(app.router.state.location.href).toBe(
      `/kraftmuaythai/${OFFERINGS.beginners._id}?theme=pool`,
    );
  });
  expect(bodyLook()).toStrictEqual({ accent: "clay", theme: "pool" });
});

test("the look stays on through the booking step to the confirmation", async () => {
  using _clock = fixedClockResource();
  const world = showcaseWorld();
  await using session = visitorSession(world);
  session.onMutation(api.booking.bookSession, () => world.bookings.get(TOKEN)!);
  await using app = await renderApp({
    initialEntry: `/kraftmuaythai/${OFFERINGS.beginners._id}/book?session=${SESSIONS.beginnersToday._id}&theme=stage&accent=rose`,
    session,
  });

  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(m.site_book_name({}, sv)), {
    target: { value: "Klara Sjöberg" },
  });
  fireEvent.change(within(dialog).getByLabelText(m.site_book_email({}, sv)), {
    target: { value: "klara@example.com" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: /^Boka · 200/ }));

  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe(`/kraftmuaythai/booking/${TOKEN}`);
  });
  expect(app.router.state.location.search).toEqual({
    accent: "rose",
    new: true,
    theme: "stage",
  });
  expect(bodyLook()).toStrictEqual({ accent: "rose", theme: "stage" });
});

test("the switcher tries themes and colours by link, and resets to the studio's look", async () => {
  using _clock = fixedClockResource();
  await using session = visitorSession(showcaseWorld());
  await using app = await renderApp({ initialEntry: "/kraftmuaythai/schedule?week=1", session });

  // One pill for wide screens (a popover), one for phones (a sheet); CSS shows one.
  const pills = switcherPills();
  expect(pills).toHaveLength(2);
  expect(pills[0]!.textContent).toContain(m.site_try_theme_badge({}, sv));
  fireEvent.click(pills[0]!);
  const panel = await screen.findByRole("dialog", { name: m.site_try_theme_title({}, sv) });
  expect(within(panel).getByText(m.site_try_theme_eyebrow({}, sv))).toBeTruthy();
  const themes = within(panel).getByRole("region", { name: m.site_try_theme_themes({}, sv) });
  expect(within(themes).getAllByRole("link")).toHaveLength(7);
  // The studio's own theme is marked as such, and is what's showing.
  const own = within(themes).getByRole("link", {
    name: new RegExp(`^${THEME_NAMES.fightnight({}, sv)}`),
  });
  expect(own.getAttribute("aria-current")).toBe("page");
  expect(own.textContent).toContain(m.site_try_theme_own({}, sv));
  const reset = within(panel).getByRole("link", { name: m.site_try_theme_reset({}, sv) });
  expect(reset.getAttribute("aria-disabled")).toBe("true");

  const riso = within(themes).getByRole("link", {
    name: new RegExp(`^${THEME_NAMES.riso({}, sv)}`),
  });
  // A real link: shareable, and it keeps the page's own params.
  expect(riso.getAttribute("href")).toBe("/kraftmuaythai/schedule?week=1&theme=riso");
  fireEvent.click(riso);
  await vi.waitFor(() => {
    expect(bodyLook()).toStrictEqual({ accent: "clay", theme: "riso" });
  });
  expect(app.router.state.location.search).toEqual({ theme: "riso", week: 1 });
  // Only the pick showing is current: not the studio's own any more.
  expect(own.getAttribute("aria-current")).toBeNull();
  expect(riso.getAttribute("aria-current")).toBe("page");

  const accents = within(panel).getByRole("region", { name: m.site_try_theme_accents({}, sv) });
  expect(within(accents).getAllByRole("link")).toHaveLength(9);
  fireEvent.click(within(accents).getByRole("link", { name: ACCENT_NAMES.teal({}, sv) }));
  await vi.waitFor(() => {
    expect(bodyLook()).toStrictEqual({ accent: "teal", theme: "riso" });
  });
  expect(
    within(accents)
      .getByRole("link", { name: ACCENT_NAMES.teal({}, sv) })
      .getAttribute("aria-current"),
  ).toBe("page");
  // Back to the studio's own theme is a link without the param.
  expect(own.getAttribute("href")).toBe("/kraftmuaythai/schedule?week=1&accent=teal");

  // Back steps through the tries: they're navigations, not state.
  app.router.history.back();
  await vi.waitFor(() => {
    expect(bodyLook()).toStrictEqual({ accent: "clay", theme: "riso" });
  });
  app.router.history.forward();
  await vi.waitFor(() => {
    expect(bodyLook()).toStrictEqual({ accent: "teal", theme: "riso" });
  });

  fireEvent.click(within(panel).getByRole("link", { name: m.site_try_theme_reset({}, sv) }));
  await vi.waitFor(() => {
    expect(bodyLook()).toStrictEqual({ accent: "clay", theme: "fightnight" });
  });
  expect(app.router.state.location.search).toEqual({ week: 1 });
});
