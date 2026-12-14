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
    expect(screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent)).toEqual([
      m.point_studio_title(),
      m.point_payments_title(),
      m.point_offerings_title(),
    ]);
  });

  it("links to the contact address by email", () => {
    using _view = renderView("en-GB");

    expect(screen.getByRole("link", { name: m.contact_cta() }).getAttribute("href")).toBe(
      "mailto:hello@marvetta.com",
    );
    expect(screen.getByRole("link", { name: "hello@marvetta.com" }).getAttribute("href")).toBe(
      "mailto:hello@marvetta.com",
    );
    expect(screen.getByRole("contentinfo").textContent).toContain(m.footer_copyright());
  });

  it("marks the current language and switches only to another one", () => {
    using view = renderView("en-GB");

    const english = screen.getByRole("button", { name: m.locale_en_gb() });
    const swedish = screen.getByRole("button", { name: m.locale_sv() });
    expect(english.getAttribute("aria-pressed")).toBe("true");
    expect(swedish.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(english);
    expect(view.onLocaleChange).not.toHaveBeenCalled();
    fireEvent.click(swedish);
    expect(view.onLocaleChange).toHaveBeenCalledExactlyOnceWith("sv");
  });
});
