// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import type { SettingsInput } from "@/components/manage/settings/settings-ui";
import { StudioDetailsView } from "@/components/manage/settings/studio-details-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { settingsFixture, studioDoc } from "@/test/studioFixtures";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function inLanguage(field: string, language: "en" | "sv") {
  return m.settings_in_language({
    field,
    language: language === "en" ? m.settings_language_en() : m.settings_language_sv(),
  });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));
}

test("the studio page shows the saved details and saves edits as a whole settings object", async () => {
  const onSave = vi.fn<(settings: SettingsInput) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <StudioDetailsView onSave={onSave} settings={settingsFixture()} />,
  );

  expect(screen.getByLabelText<HTMLInputElement>(m.settings_name_label()).value).toBe(
    "Kraft Muay Thai",
  );
  expect(
    screen.getByLabelText<HTMLInputElement>(inLanguage(m.settings_tagline_label(), "sv")).value,
  ).toBe("Thaiboxning på Södermalm");
  // Nothing changed yet, so there is nothing to save.
  expect(screen.getByRole("button", { name: m.settings_save() }).hasAttribute("disabled")).toBe(
    true,
  );

  fill(m.settings_name_label(), "  Kraft Thaiboxning ");
  fill(inLanguage(m.settings_tagline_label(), "en"), "Thai boxing for everyone");
  fill(m.settings_instagram_label(), "@kraft.sthlm");
  fill(m.settings_phone_label(), "08-123 45 67");
  fill(m.settings_email_label(), "");
  fireEvent.change(screen.getByLabelText(m.settings_locale_label()), {
    target: { value: "en-GB" },
  });
  fireEvent.change(screen.getByLabelText(m.settings_time_zone_label()), {
    target: { value: "Europe/London" },
  });
  expect(screen.getByText(m.settings_unsaved())).toBeTruthy();
  save();

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  const studio = studioDoc();
  expect(onSave).toHaveBeenCalledWith({
    about: studio.about,
    accent: "clay",
    cancellationWindowHours: 24,
    contact: { email: null, instagram: "kraft.sthlm", phone: "08-123 45 67" },
    currency: "SEK",
    defaultLocale: "en-GB",
    languages: ["en-GB", "sv"],
    location: studio.location,
    name: "Kraft Thaiboxning",
    tagline: { en: "Thai boxing for everyone", sv: "Thaiboxning på Södermalm" },
    theme: "fightnight",
    timeZone: "Europe/London",
  });
  // Saved: the form is clean again.
  await vi.waitFor(() => {
    expect(screen.getByRole("button", { name: m.settings_save() }).hasAttribute("disabled")).toBe(
      true,
    );
  });
});

test("turning off the fixed place saves no location", async () => {
  const onSave = vi.fn<(settings: SettingsInput) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <StudioDetailsView onSave={onSave} settings={settingsFixture()} />,
  );

  expect(screen.getByLabelText(m.settings_street_label())).toBeTruthy();
  fireEvent.click(screen.getByRole("switch"));
  expect(screen.queryByLabelText(m.settings_street_label())).toBeNull();
  expect(screen.getByText(m.settings_no_location())).toBeTruthy();
  save();

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0].location).toBeNull();
});

test("a studio without a place starts with the toggle off; turning it on asks for street and city", async () => {
  const onSave = vi.fn<(settings: SettingsInput) => Promise<void>>().mockResolvedValue(undefined);
  const studio = studioDoc({ location: null, timeZone: "America/New_York" });
  using _view = await renderWithRouter(
    <StudioDetailsView onSave={onSave} settings={settingsFixture({ studio })} />,
  );

  // An unusual zone is still offered, first.
  const zone = screen.getByLabelText<HTMLSelectElement>(m.settings_time_zone_label());
  expect(zone.value).toBe("America/New_York");
  expect(zone.options[0]?.textContent).toBe("New York");

  fireEvent.click(screen.getByRole("switch"));
  fill(m.settings_venue_label(), "Studio 3");
  fill(m.settings_email_label(), "not-an-email");
  save();

  expect(await screen.findByText(m.settings_validation_street())).toBeTruthy();
  expect(screen.getByText(m.settings_validation_city())).toBeTruthy();
  expect(screen.getByText(m.validation_email_invalid())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();

  fill(m.settings_street_label(), "Hornsgatan 1");
  fill(m.settings_city_label(), "Stockholm");
  fill(m.settings_email_label(), "hej@example.com");
  fill(m.settings_name_label(), "");
  save();
  expect(await screen.findByText(m.validation_studio_name_required())).toBeTruthy();

  fill(m.settings_name_label(), "Studio 3");
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({
    contact: { email: "hej@example.com", instagram: "kraftmuaythai", phone: null },
    location: {
      city: "Stockholm",
      directions: { en: "", sv: "" },
      postcode: "",
      street: "Hornsgatan 1",
      venueName: "Studio 3",
    },
  });
});

test("a studio in one language edits plain fields; turning a language on adds its side", async () => {
  const onSave = vi.fn<(settings: SettingsInput) => Promise<void>>().mockResolvedValue(undefined);
  const settings = settingsFixture();
  using _view = await renderWithRouter(
    <StudioDetailsView
      onSave={onSave}
      settings={{
        ...settings,
        studio: { ...settings.studio, defaultLocale: "sv", languages: ["sv"] },
      }}
    />,
  );

  // One language: the tagline is just "Tagline", no language tags, no main-language pick.
  expect(screen.getByLabelText<HTMLInputElement>(m.settings_tagline_label()).value).toBe(
    "Thaiboxning på Södermalm",
  );
  expect(screen.queryByLabelText(inLanguage(m.settings_tagline_label(), "en"))).toBeNull();
  expect(screen.queryByLabelText(m.settings_locale_label())).toBeNull();

  // English on: both sides show, the English text kept from before.
  fireEvent.click(screen.getByRole("checkbox", { name: m.locale_en_gb() }));
  expect(
    screen.getByLabelText<HTMLInputElement>(inLanguage(m.settings_tagline_label(), "en")).value,
  ).toBe("Thai boxing on Södermalm");
  expect(screen.getByLabelText(m.settings_locale_label())).toBeTruthy();
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ defaultLocale: "sv", languages: ["en-GB", "sv"] }),
    );
  });
});

test("no language at all can't be saved, and a new currency warns that nothing converts", async () => {
  const onSave = vi.fn<(settings: SettingsInput) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <StudioDetailsView onSave={onSave} settings={settingsFixture()} />,
  );

  fireEvent.click(screen.getByRole("checkbox", { name: m.locale_en_gb() }));
  fireEvent.click(screen.getByRole("checkbox", { name: m.locale_sv() }));
  save();
  expect(await screen.findByText(m.settings_languages_required())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox", { name: m.locale_sv() }));

  expect(screen.getByText(m.settings_currency_description())).toBeTruthy();
  fill(m.settings_currency_label(), "EUR");
  expect(screen.getByRole("status").textContent).toBe(
    m.settings_currency_warning({ from: "SEK", to: "EUR" }),
  );
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ currency: "EUR", defaultLocale: "sv", languages: ["sv"] }),
    );
  });
});
