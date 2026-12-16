// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { MAX_HIGHLIGHTS, WebsiteView } from "@/components/manage/settings/website-view";
import type { PageContent } from "@/components/manage/settings/website-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { settingsFixture } from "@/test/studioFixtures";

function inLanguage(field: string, language: "en" | "sv") {
  return m.settings_in_language({
    field,
    language: language === "en" ? m.settings_language_en() : m.settings_language_sv(),
  });
}

function section(title: string) {
  const heading = screen.getByRole("heading", { name: title });
  return within(heading.closest("section")!);
}

function renderWebsite(page: PageContent) {
  const onSave = vi.fn<(page: PageContent) => Promise<void>>().mockResolvedValue(undefined);
  return renderWithRouter(
    <WebsiteView onSave={onSave} settings={settingsFixture({ page })} />,
  ).then((view) => Object.assign(view, { onSave }));
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));
}

const PAGE = settingsFixture().page;

test("the bio and a new highlight, moved to the top, are saved with the rest of the page", async () => {
  using view = await renderWebsite(PAGE);

  expect(
    screen.getByLabelText<HTMLTextAreaElement>(inLanguage(m.settings_bio_label(), "sv")).value,
  ).toBe("Elin har tränat thaiboxning i tolv år.");
  fireEvent.change(screen.getByLabelText(inLanguage(m.settings_bio_label(), "en")), {
    target: { value: "Elin has coached for twelve years." },
  });

  // A second highlight, written in Swedish only…
  const highlights = section(m.settings_highlights_title());
  fireEvent.click(highlights.getByRole("button", { name: m.settings_highlight_add() }));
  const titles = highlights.getAllByLabelText(inLanguage(m.settings_highlight_title_label(), "sv"));
  fireEvent.change(titles[1]!, { target: { value: "Små grupper" } });
  // …moved to the top.
  fireEvent.click(
    highlights.getByRole("button", {
      name: m.settings_item_move_up({ item: m.settings_highlight_item({ number: 2 }) }),
    }),
  );
  save();

  await vi.waitFor(() => {
    expect(view.onSave).toHaveBeenCalledOnce();
  });
  expect(view.onSave).toHaveBeenCalledWith({
    ...PAGE,
    bio: { en: "Elin has coached for twelve years.", sv: "Elin har tränat thaiboxning i tolv år." },
    highlights: [
      { body: { en: "", sv: "" }, title: { en: "", sv: "Små grupper" } },
      PAGE.highlights[0],
    ],
  });
});

test("a question and a highlight go, and a new testimonial goes first", async () => {
  using view = await renderWebsite(PAGE);

  const faq = section(m.settings_faq_title());
  fireEvent.click(
    faq.getByRole("button", {
      name: m.settings_item_remove({ item: m.settings_faq_item({ number: 1 }) }),
    }),
  );
  expect(faq.getByText(m.settings_list_empty())).toBeTruthy();
  const testimonials = section(m.settings_testimonials_title());
  fireEvent.click(testimonials.getByRole("button", { name: m.settings_testimonial_add() }));
  fireEvent.change(testimonials.getAllByLabelText(m.settings_testimonial_name_label())[1]!, {
    target: { value: "Sam" },
  });
  fireEvent.change(
    testimonials.getAllByLabelText(inLanguage(m.settings_testimonial_quote_label(), "en"))[1]!,
    { target: { value: "Worth every minute." } },
  );
  // Sam goes first; the only highlight goes.
  fireEvent.click(
    testimonials.getByRole("button", {
      name: m.settings_item_move_up({ item: m.settings_testimonial_item({ number: 2 }) }),
    }),
  );
  fireEvent.click(
    testimonials.getByRole("button", {
      name: m.settings_item_remove({ item: m.settings_testimonial_item({ number: 2 }) }),
    }),
  );
  const highlights = section(m.settings_highlights_title());
  fireEvent.click(
    highlights.getByRole("button", {
      name: m.settings_item_remove({ item: m.settings_highlight_item({ number: 1 }) }),
    }),
  );
  save();

  await vi.waitFor(() => {
    expect(view.onSave).toHaveBeenCalledOnce();
  });
  expect(view.onSave).toHaveBeenCalledWith({
    ...PAGE,
    faq: [],
    highlights: [],
    testimonials: [
      { context: { en: "", sv: "" }, name: "Sam", quote: { en: "Worth every minute.", sv: "" } },
    ],
  });
});

test("an item needs its heading in at least one language, and a testimonial a name", async () => {
  using view = await renderWebsite({ ...PAGE, faq: [], highlights: [], testimonials: [] });

  fireEvent.click(screen.getByRole("button", { name: m.settings_highlight_add() }));
  fireEvent.click(screen.getByRole("button", { name: m.settings_faq_add() }));
  fireEvent.click(screen.getByRole("button", { name: m.settings_testimonial_add() }));
  save();

  await vi.waitFor(() => {
    expect(screen.getAllByText(m.settings_validation_one_language())).toHaveLength(4);
  });
  expect(screen.getByText(m.settings_validation_name())).toBeTruthy();
  expect(view.onSave).not.toHaveBeenCalled();

  // Moving down from the top works too, and the last one can't go further.
  const faq = section(m.settings_faq_title());
  fireEvent.click(faq.getByRole("button", { name: m.settings_faq_add() }));
  const second = m.settings_faq_item({ number: 2 });
  expect(
    faq
      .getByRole("button", { name: m.settings_item_move_down({ item: second }) })
      .hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.click(
    faq.getByRole("button", {
      name: m.settings_item_move_down({ item: m.settings_faq_item({ number: 1 }) }),
    }),
  );
});

test("a full list can't grow", async () => {
  const highlight = PAGE.highlights[0]!;
  using _view = await renderWebsite({
    ...PAGE,
    highlights: Array.from({ length: MAX_HIGHLIGHTS }, () => highlight),
  });

  const highlights = section(m.settings_highlights_title());
  expect(highlights.queryByRole("button", { name: m.settings_highlight_add() })).toBeNull();
  expect(highlights.getByText(m.settings_list_full())).toBeTruthy();
});

test("list items fold to their title; new ones and ones with a mistake open", async () => {
  using _view = await renderWebsite(PAGE);

  const faq = section(m.settings_faq_title());
  const first = faq.getByRole("listitem").querySelector("details")!;
  // Saved items start folded, showing what the page shows first.
  expect(first.open).toBe(false);
  expect(
    within(first.querySelector("summary")!).getByText(/./, { selector: ".truncate" }).textContent,
  ).not.toBe(m.settings_item_untitled());

  fireEvent.click(faq.getByRole("button", { name: m.settings_faq_add() }));
  const added = faq.getAllByRole("listitem")[1]!.querySelector("details")!;
  expect(added.open).toBe(true);
  expect(within(added).getByText(m.settings_item_untitled())).toBeTruthy();

  // Fold the new, empty question and save: it opens again with its mistake marked.
  added.open = false;
  save();
  await vi.waitFor(() => {
    expect(added.open).toBe(true);
  });
  expect(within(added).getByRole("img", { name: m.settings_item_has_errors() })).toBeTruthy();
});

test("a studio in one language writes each text once, with no language tags", async () => {
  const settings = settingsFixture();
  const onSave = vi.fn<(page: PageContent) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <WebsiteView
      onSave={onSave}
      settings={{
        ...settings,
        studio: { ...settings.studio, defaultLocale: "en-GB", languages: ["en-GB"] },
      }}
    />,
  );

  expect(screen.queryByText(m.settings_bilingual_hint())).toBeNull();
  expect(screen.queryByLabelText(inLanguage(m.settings_bio_label(), "sv"))).toBeNull();
  const bio = screen.getByLabelText<HTMLTextAreaElement>(m.settings_bio_label());
  // The Swedish bio stays stored, untouched, while English is the page's language.
  fireEvent.change(bio, { target: { value: "Elin has coached for twelve years." } });
  // A new question with nothing in English can't be saved.
  const faq = section(m.settings_faq_title());
  fireEvent.click(faq.getByRole("button", { name: m.settings_faq_add() }));
  save();
  expect((await screen.findAllByText(m.settings_validation_required())).length).toBeGreaterThan(0);
  expect(onSave).not.toHaveBeenCalled();
});
