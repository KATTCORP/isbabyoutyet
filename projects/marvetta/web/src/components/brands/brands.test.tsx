// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import { brandViews } from "@/components/brands/registry";
import { BRAND_KEYS } from "@/lib/brands";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The rendered view's locale handler spy; disposing unmounts it. */
type RenderedView = Disposable & { onLocaleChange: Mock<(locale: Locale) => void> };

function renderBrand(key: (typeof BRAND_KEYS)[number]): RenderedView {
  const BrandView = brandViews[key];
  const onLocaleChange = vi.fn<(locale: Locale) => void>();
  render(
    <BrandView contactEmail="hello@marvetta.com" locale="sv" onLocaleChange={onLocaleChange} />,
  );
  return { onLocaleChange, [Symbol.dispose]: cleanup };
}

describe.each(BRAND_KEYS)("the %s brand", (key) => {
  it("keeps the page's copy: one pitch, the three points, contact and owner", () => {
    using _view = renderBrand(key);

    expect(screen.getAllByRole("heading", { level: 1 }).map((node) => node.textContent)).toEqual([
      m.pitch(),
    ]);
    const subheadings = screen
      .getAllByRole("heading", { level: 2 })
      .map((node) => node.textContent);
    expect(subheadings).toEqual(
      expect.arrayContaining([
        m.point_studio_title(),
        m.point_payments_title(),
        m.point_offerings_title(),
      ]),
    );
    expect(document.body.textContent).toContain(m.coming_soon());
    expect(document.body.textContent).toContain(m.intro());
    expect(screen.getByRole("link", { name: m.contact_cta() }).getAttribute("href")).toBe(
      "mailto:hello@marvetta.com",
    );
    expect(screen.getByRole("link", { name: "hello@marvetta.com" }).getAttribute("href")).toBe(
      "mailto:hello@marvetta.com",
    );
    expect(screen.getByRole("contentinfo").textContent).toContain(m.footer_copyright());
  });

  it("switches language only to another one", () => {
    using view = renderBrand(key);

    const swedish = screen.getByRole("button", { name: m.locale_sv() });
    expect(swedish.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(swedish);
    expect(view.onLocaleChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: m.locale_en_gb() }));
    expect(view.onLocaleChange).toHaveBeenCalledExactlyOnceWith("en-GB");
  });
});
