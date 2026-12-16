// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { StudioShellView } from "@/components/manage/studio-shell";
import type { ShellStudio, StudioShellProps } from "@/components/manage/studio-shell";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { renderWithRouter } from "@/test/renderWithRouter";
import { fakeId } from "@/test/studioFixtures";

const KRAFT: ShellStudio = {
  _id: fakeId<"studios">("kraft"),
  accent: "clay",
  bookingState: "open",
  name: "Kraft Muay Thai",
  slug: "kraftmuaythai",
};
const PILATES: ShellStudio = {
  _id: fakeId<"studios">("pilates"),
  accent: "rose",
  bookingState: "paused",
  name: "Hannah Price Pilates",
  slug: "c-5sf9sc",
};

/** The page the shell frames. */
const PAGE = "Page";

function props(overrides: Partial<StudioShellProps> = {}): StudioShellProps {
  return {
    children: <p>{PAGE}</p>,
    coach: { email: "elin@example.com", name: "Elin Andersson" },
    locale: "en-GB",
    onLocaleChange: vi.fn<(locale: Locale) => void>(),
    onSignOut: vi.fn<() => void>(),
    signingOut: false,
    studio: KRAFT,
    studios: [KRAFT, PILATES],
    ...overrides,
  };
}

test("the shell frames the page with the studio, its sections and its public address", async () => {
  using view = await renderWithRouter(<StudioShellView {...props()} />);

  expect(screen.getByText(PAGE)).toBeTruthy();
  expect(view.container.querySelector("[data-accent]")?.getAttribute("data-accent")).toBe("clay");
  // A sidebar and a phone tab bar, each with every section.
  const navs = screen.getAllByRole("navigation", { name: m.shell_nav_label() });
  expect(navs).toHaveLength(2);
  for (const nav of navs) {
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      `/studio/${KRAFT._id}`,
      `/studio/${KRAFT._id}/schedule`,
      `/studio/${KRAFT._id}/offerings`,
      `/studio/${KRAFT._id}/clients`,
      `/studio/${KRAFT._id}/settings`,
    ]);
  }
  const publicPage = screen.getByRole("link", { name: /marvetta\.com\/kraftmuaythai/ });
  expect(publicPage.getAttribute("href")).toBe("/kraftmuaythai");
  expect(publicPage.getAttribute("target")).toBe("_blank");
});

test("the switcher lists the coach's studios and a way to start another", async () => {
  using _view = await renderWithRouter(<StudioShellView {...props()} />);

  fireEvent.click(screen.getAllByRole("button", { name: m.shell_switch_studio() })[0]!);

  const menu = await screen.findByRole("menu");
  expect(within(menu).getByText(m.shell_your_studios())).toBeTruthy();
  expect(
    within(menu)
      .getByRole("menuitem", { name: /Hannah Price Pilates/ })
      .getAttribute("href"),
  ).toBe(`/studio/${PILATES._id}`);
  expect(
    within(menu).getByRole("menuitem", { name: m.shell_new_studio() }).getAttribute("href"),
  ).toBe("/studio/new");
});

test("a paused studio says so beside its name", async () => {
  using _view = await renderWithRouter(<StudioShellView {...props({ studio: PILATES })} />);

  expect(screen.getAllByText(m.shell_booking_paused()).length).toBeGreaterThan(0);
});

test("the account menu switches language and signs out", async () => {
  const view = props();
  using _view = await renderWithRouter(<StudioShellView {...view} />);

  fireEvent.click(screen.getAllByRole("button", { name: m.shell_account() })[0]!);
  const menu = await screen.findByRole("menu");
  expect(within(menu).getByText("elin@example.com")).toBeTruthy();
  fireEvent.click(within(menu).getByRole("menuitemradio", { name: m.locale_sv() }));
  expect(view.onLocaleChange).toHaveBeenCalledWith("sv");

  fireEvent.click(within(menu).getByRole("menuitem", { name: m.sign_out_button() }));
  expect(view.onSignOut).toHaveBeenCalledOnce();
});

test("English can be picked back from Swedish", async () => {
  const view = props({ locale: "sv" });
  using _view = await renderWithRouter(<StudioShellView {...view} />);

  fireEvent.click(screen.getAllByRole("button", { name: m.shell_account() })[1]!);
  fireEvent.click(await screen.findByRole("menuitemradio", { name: m.locale_en_gb() }));
  expect(view.onLocaleChange).toHaveBeenCalledWith("en-GB");
});

test("signing out shows a spinner in place of the coach's initials", async () => {
  using _view = await renderWithRouter(<StudioShellView {...props({ signingOut: true })} />);

  expect(screen.queryByText("EA")).toBeNull();
});
