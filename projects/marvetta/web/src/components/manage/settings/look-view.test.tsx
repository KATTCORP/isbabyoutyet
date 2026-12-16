// @vitest-environment jsdom
import { THEME_KEYS } from "@marvetta/backend/src/studioOptions";
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { LookView } from "@/components/manage/settings/look-view";
import type { SettingsInput } from "@/components/manage/settings/settings-ui";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { settingsFixture } from "@/test/studioFixtures";

/** What the preview card shows: its accent and theme keys. */
type PreviewKeys = { accent: string | null; theme: string | null };

function preview(): PreviewKeys {
  const card = screen.getByRole("img", { name: m.preview_label() });
  return {
    accent: card.getAttribute("data-accent"),
    theme: card.getAttribute("data-studio-theme"),
  };
}

test("picking a style and a colour previews them live, then saves them", async () => {
  const onSave = vi.fn<(settings: SettingsInput) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<LookView onSave={onSave} settings={settingsFixture()} />);

  expect(preview()).toEqual({ accent: "clay", theme: "fightnight" });
  expect(
    screen
      .getByRole("radio", { name: new RegExp(m.theme_fightnight()) })
      .getAttribute("aria-checked"),
  ).toBe("true");
  expect(screen.getByRole("radio", { name: m.accent_clay() }).getAttribute("aria-checked")).toBe(
    "true",
  );

  fireEvent.click(screen.getByRole("radio", { name: new RegExp(m.theme_riso()) }));
  fireEvent.click(screen.getByRole("radio", { name: m.accent_ocean() }));

  expect(preview()).toEqual({ accent: "ocean", theme: "riso" });
  // Every style's tile is a miniature of that theme, in the colour just picked.
  const tiles = screen
    .getAllByRole("radio")
    .flatMap((radio) => [...radio.querySelectorAll("[data-studio-theme]")]);
  expect(tiles.map((tile) => tile.getAttribute("data-studio-theme"))).toEqual([...THEME_KEYS]);
  expect(new Set(tiles.map((tile) => tile.getAttribute("data-accent")))).toEqual(
    new Set(["ocean"]),
  );
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({
    accent: "ocean",
    cancellationWindowHours: 24,
    name: "Kraft Muay Thai",
    theme: "riso",
  });
});
