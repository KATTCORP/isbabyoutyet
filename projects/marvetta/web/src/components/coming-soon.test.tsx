// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import { ComingSoonView } from "@/components/coming-soon";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { renderWithRouter } from "@/test/renderWithRouter";

/** The rendered view's locale handler spy; disposing unmounts it. */
type RenderedView = Disposable & { onLocaleChange: Mock<(locale: Locale) => void> };

async function renderView(
  locale: Locale,
  opts: { coachSignIn: boolean } = { coachSignIn: false },
): Promise<RenderedView> {
  const onLocaleChange = vi.fn<(locale: Locale) => void>();
  const view = await renderWithRouter(
    <ComingSoonView
      coachSignIn={opts.coachSignIn}
      contactEmail="hello@marvetta.com"
      locale={locale}
      onLocaleChange={onLocaleChange}
      waitlist={{ onSubmit: () => {}, pending: false, status: null }}
    />,
  );
  return {
    onLocaleChange,
    [Symbol.dispose]() {
      view[Symbol.dispose]();
    },
  };
}

describe("ComingSoonView", () => {
  it("shows the pitch, the three points and the coming-soon status", async () => {
    using _view = await renderView("en-GB");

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

  it("shows an example week of coaches' classes as split times", async () => {
    using _view = await renderView("en-GB");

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

  it("keeps the stopwatch and track drawings out of the accessibility tree", async () => {
    using _view = await renderView("en-GB");

    for (const svg of document.querySelectorAll("svg")) {
      expect(svg.closest("[aria-hidden]")).not.toBeNull();
    }
    expect(screen.getByText(m.finish()).closest("[aria-hidden]")).not.toBeNull();
  });

  it("puts the contact address and owner in the footer", async () => {
    using _view = await renderView("en-GB");

    expect(screen.getByRole("link", { name: "hello@marvetta.com" }).getAttribute("href")).toBe(
      "mailto:hello@marvetta.com",
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.getByRole("contentinfo").textContent).toContain(m.footer_copyright());
  });

  it("jumps from the hero down to the start list", async () => {
    using _view = await renderView("en-GB");

    expect(screen.getByRole("link", { name: m.waitlist_jump() }).getAttribute("href")).toBe(
      "#waitlist",
    );
    expect(screen.getByRole("region", { name: m.waitlist_title() }).getAttribute("id")).toBe(
      "waitlist",
    );
  });

  it("has a discreet coach sign-in link in the footer, unless the site is gated", async () => {
    {
      using _view = await renderView("en-GB", { coachSignIn: true });
      const link = screen.getByRole("link", { name: m.coach_sign_in() });
      expect(screen.getByRole("contentinfo").contains(link)).toBe(true);
      expect(link.getAttribute("href")).toBe("/auth/login");
    }
    using _view = await renderView("en-GB");
    expect(screen.queryByRole("link", { name: m.coach_sign_in() })).toBeNull();
  });

  it("marks the current language and switches only to another one", async () => {
    using view = await renderView("sv");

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
