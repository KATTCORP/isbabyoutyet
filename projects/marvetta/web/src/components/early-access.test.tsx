// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EarlyAccessView } from "@/components/early-access";
import type { EarlyAccessStatus } from "@/lib/early-access";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { renderWithRouter } from "@/test/renderWithRouter";

async function renderView(props: { status: EarlyAccessStatus | null; unlocked: boolean }) {
  const onLocaleChange = vi.fn<(locale: Locale) => void>();
  const view = await renderWithRouter(
    <EarlyAccessView
      locale="en-GB"
      onLocaleChange={onLocaleChange}
      status={props.status}
      unlocked={props.unlocked}
    />,
  );
  return Object.assign(view, { onLocaleChange });
}

describe("EarlyAccessView", () => {
  it("posts the code natively, as a password field, never in the URL", async () => {
    using _view = await renderView({ status: null, unlocked: false });

    const code = screen.getByLabelText(m.early_access_code_label());
    expect(code.getAttribute("type")).toBe("password");
    expect(code.getAttribute("name")).toBe("code");
    const form = code.closest("form");
    expect(form?.getAttribute("method")).toBe("post");
    expect(form?.getAttribute("action")).toBe("/early-access");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("points people without a code to the start list", async () => {
    using _view = await renderView({ status: null, unlocked: false });

    expect(screen.getByRole("link", { name: m.early_access_waitlist() }).getAttribute("href")).toBe(
      "/#waitlist",
    );
  });

  it.each([
    ["wrong", m.early_access_wrong()],
    ["unavailable", m.early_access_unavailable()],
  ] as const)("explains a %s code next to the field", async (status, message) => {
    using _view = await renderView({ status, unlocked: false });

    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(screen.getByLabelText(m.early_access_code_label()).getAttribute("aria-invalid")).toBe(
      "true",
    );
  });

  it("confirms locking again", async () => {
    using _view = await renderView({ status: "locked", unlocked: false });

    expect(screen.getByRole("status").textContent).toBe(m.early_access_locked());
  });

  it("once unlocked, links into Marvetta and offers to lock again", async () => {
    using _view = await renderView({ status: "unlocked", unlocked: true });

    expect(screen.queryByLabelText(m.early_access_code_label())).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(m.early_access_unlocked_title());
    expect(
      screen.getByRole("link", { name: new RegExp(m.early_access_go()) }).getAttribute("href"),
    ).toBe("/");
    const lock = screen.getByRole("button", { name: m.early_access_lock() });
    const form = lock.closest("form");
    expect(form?.getAttribute("method")).toBe("post");
    expect(form?.querySelector<HTMLInputElement>('input[name="intent"]')?.value).toBe("lock");
  });

  it("switches language", async () => {
    using view = await renderView({ status: null, unlocked: false });

    fireEvent.click(screen.getByRole("button", { name: m.locale_sv() }));

    expect(view.onLocaleChange).toHaveBeenCalledExactlyOnceWith("sv");
  });
});
