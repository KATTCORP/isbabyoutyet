// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import { ComingSoonView } from "@/components/coming-soon";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The rendered view's locale handler spy; disposing unmounts it. */
type RenderedView = Disposable & { onLocaleChange: Mock<(locale: Locale) => void> };

function renderView(locale: Locale): RenderedView {
  cleanup();
  const onLocaleChange = vi.fn<(locale: Locale) => void>();
  render(
    <ComingSoonView
      contactEmail="hello@marvetta.com"
      locale={locale}
      onLocaleChange={onLocaleChange}
      waitlist={{ onSubmit: () => {}, pending: false, status: null }}
    />,
  );
  return {
    onLocaleChange,
    [Symbol.dispose]() {
      cleanup();
    },
  };
}

describe("ComingSoonView", () => {
  it("shows the pitch, the three points and the coming-soon status", () => {
    using _view = renderView("en-GB");

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.pitch());
    expect(screen.getByText(m.coming_soon())).toBeTruthy();
    expect(screen.getByText(m.intro())).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent)).toEqual([
      m.point_studio_title(),
      m.point_payments_title(),
      m.point_offerings_title(),
      m.waitlist_title(),
    ]);
  });

  it("shows an example week of coaches' classes as split times", () => {
    using _view = renderView("en-GB");

    const rows = screen.getAllByRole("listitem").filter((row) => row.closest("figure"));
    expect(rows).toHaveLength(5);
    const text = rows.map((row) => row.textContent).join("\n");
    expect(text).toContain(m.sample_mums_title());
    expect(text).toContain(m.sample_with_coach({ name: "Nina" }));
    expect(text).toContain(m.sample_spots({ count: 3 }));
    expect(text).toContain(m.sample_full());
    expect(text).toContain(m.sample_one_to_one());
    expect(text).toContain(m.sample_price({ price: "650" }));
    expect(rows.filter((row) => row.className.includes("splits__row--full"))).toHaveLength(1);
  });

  it("keeps the stopwatch and track drawings out of the accessibility tree", () => {
    using _view = renderView("en-GB");

    for (const svg of document.querySelectorAll("svg")) {
      expect(svg.closest("[aria-hidden]")).not.toBeNull();
    }
    expect(screen.getByText(m.finish()).closest("[aria-hidden]")).not.toBeNull();
  });

  it("puts the contact address and owner in the footer", () => {
    using _view = renderView("en-GB");

    expect(screen.getByRole("link", { name: "hello@marvetta.com" }).getAttribute("href")).toBe(
      "mailto:hello@marvetta.com",
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.getByRole("contentinfo").textContent).toContain(m.footer_copyright());
  });

  it("jumps from the hero down to the start list", () => {
    using _view = renderView("en-GB");

    expect(screen.getByRole("link", { name: m.waitlist_jump() }).getAttribute("href")).toBe(
      "#waitlist",
    );
    expect(screen.getByRole("region", { name: m.waitlist_title() }).getAttribute("id")).toBe(
      "waitlist",
    );
  });

  it("marks the current language and switches only to another one", () => {
    using view = renderView("sv");

    const english = screen.getByRole("button", { name: m.locale_en_gb() });
    const swedish = screen.getByRole("button", { name: m.locale_sv() });
    expect(swedish.getAttribute("aria-pressed")).toBe("true");
    expect(english.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(swedish);
    expect(view.onLocaleChange).not.toHaveBeenCalled();
    fireEvent.click(english);
    expect(view.onLocaleChange).toHaveBeenCalledExactlyOnceWith("en-GB");
  });
});
