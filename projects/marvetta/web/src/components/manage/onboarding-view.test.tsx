// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { currencyForZone, OnboardingView } from "@/components/manage/onboarding-view";
import type { NewStudio } from "@/components/manage/onboarding-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { fakeId } from "@/test/studioFixtures";

const KRAFT = "Kraft Muay Thai";
const ASA = "Åsa Lindqvist-Öberg";

function render(opts: { backTo: boolean; timeZone: string }) {
  const onCreate = vi.fn<(values: NewStudio) => Promise<void>>(async () => {});
  return renderWithRouter(
    <OnboardingView
      backTo={opts.backTo ? { name: KRAFT, studioId: fakeId("kraft") } : null}
      coachName={ASA}
      locale="en-GB"
      onCreate={onCreate}
      timeZone={opts.timeZone}
    />,
  ).then((view) => Object.assign(view, { onCreate }));
}

test("a first studio: name it, see the suggested address, and create it", async () => {
  using view = await render({ backTo: false, timeZone: "Europe/Stockholm" });

  expect(
    screen.getByRole("heading", { level: 1, name: m.onboarding_title({ name: "Åsa" }) }),
  ).toBeTruthy();
  expect(screen.getByText(m.onboarding_name_hint())).toBeTruthy();
  fireEvent.change(screen.getByLabelText(m.onboarding_name_label()), {
    target: { value: "Åsa's Yoga Loft" },
  });
  expect(
    await screen.findByText(
      m.onboarding_name_suggestion({ address: "marvetta.com/asa-s-yoga-loft" }),
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("radio", { name: /Svenska/ }));
  fireEvent.click(screen.getByRole("button", { name: m.onboarding_create() }));

  await vi.waitFor(() => {
    expect(view.onCreate).toHaveBeenCalledWith({
      currency: "SEK",
      defaultLocale: "sv",
      // Just the coach's own language unless they ask for both.
      languages: ["sv"],
      name: "Åsa's Yoga Loft",
      timeZone: "Europe/Stockholm",
    });
  });
});

test("a studio needs a name", async () => {
  using view = await render({ backTo: false, timeZone: "Europe/Stockholm" });

  fireEvent.click(screen.getByRole("button", { name: m.onboarding_create() }));

  expect(await screen.findByText(m.validation_studio_name_required())).toBeTruthy();
  expect(view.onCreate).not.toHaveBeenCalled();
});

test("another studio links back to the first, and an unusual zone is offered first", async () => {
  using _view = await render({ backTo: true, timeZone: "America/New_York" });

  expect(
    screen.getByRole("heading", { level: 1, name: m.onboarding_title_another() }),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: m.onboarding_back({ name: "Kraft Muay Thai" }) })
      .getAttribute("href"),
  ).toBe(`/studio/${fakeId("kraft")}`);
  expect(screen.getByLabelText(m.onboarding_time_zone_label())).toBe(
    screen.getByDisplayValue("New York"),
  );
  expect(screen.getByRole("option", { name: "New York" })).toBeTruthy();
});

test("London and Dublin studios default to pounds", () => {
  expect(currencyForZone("Europe/London")).toBe("GBP");
  expect(currencyForZone("Europe/Dublin")).toBe("EUR");
  expect(currencyForZone("Europe/Oslo")).toBe("NOK");
  expect(currencyForZone("America/New_York")).toBe("USD");
  expect(currencyForZone("Asia/Tokyo")).toBe("SEK");
  expect(currencyForZone("Europe/Stockholm")).toBe("SEK");
});

test("a coach can write in both languages from the start, and price in euros", async () => {
  using view = await render({ backTo: false, timeZone: "Europe/Berlin" });

  fireEvent.change(screen.getByLabelText(m.onboarding_name_label()), {
    target: { value: "Studio Nord" },
  });
  // The suggested currency follows the clock: euros in Berlin.
  expect(screen.getByLabelText<HTMLSelectElement>(m.onboarding_currency_label()).value).toBe("EUR");
  fireEvent.click(screen.getByRole("checkbox", { name: m.onboarding_also_swedish() }));
  fireEvent.click(screen.getByRole("button", { name: m.onboarding_create() }));

  await vi.waitFor(() => {
    expect(view.onCreate).toHaveBeenCalledWith({
      currency: "EUR",
      defaultLocale: "en-GB",
      languages: ["en-GB", "sv"],
      name: "Studio Nord",
      timeZone: "Europe/Berlin",
    });
  });
});

test("a Swedish-first coach can add English", async () => {
  using view = await render({ backTo: false, timeZone: "Europe/Stockholm" });

  fireEvent.change(screen.getByLabelText(m.onboarding_name_label()), {
    target: { value: "Kraft" },
  });
  fireEvent.click(screen.getByRole("radio", { name: /Svenska/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: m.onboarding_also_english() }));
  fireEvent.click(screen.getByRole("button", { name: m.onboarding_create() }));

  await vi.waitFor(() => {
    expect(view.onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ defaultLocale: "sv", languages: ["sv", "en-GB"] }),
    );
  });
});
