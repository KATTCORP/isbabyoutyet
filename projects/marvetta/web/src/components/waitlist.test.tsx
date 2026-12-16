// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WaitlistSection } from "@/components/waitlist";
import type { WaitlistFormProps } from "@/components/waitlist";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

type RenderedForm = Disposable & { onSubmit: ReturnType<typeof vi.fn<(form: FormData) => void>> };

function renderForm(
  props: Omit<WaitlistFormProps, "action" | "defaultRole" | "onSubmit">,
): RenderedForm {
  const onSubmit = vi.fn<(form: FormData) => void>();
  render(<WaitlistSection {...props} action="/" defaultRole="coach" onSubmit={onSubmit} />);
  return {
    onSubmit,
    [Symbol.dispose]() {
      cleanup();
    },
  };
}

describe("WaitlistSection", () => {
  it("posts natively to / before the page's script takes over", () => {
    using _form = renderForm({ pending: false, status: null });

    const form = screen.getByRole("button", { name: m.waitlist_submit() }).closest("form");
    expect(form?.getAttribute("action")).toBe("/");
    expect(form?.getAttribute("method")).toBe("post");
  });

  it("asks for the lane (coach first), email and city", () => {
    using _form = renderForm({ pending: false, status: null });

    const group = screen.getByRole("group", { name: m.waitlist_role_legend() });
    const coach = screen.getByRole("radio", { name: new RegExp(m.waitlist_role_coach()) });
    const client = screen.getByRole("radio", { name: new RegExp(m.waitlist_role_client()) });
    expect(group.contains(coach)).toBe(true);
    expect(coach).toHaveProperty("checked", true);
    expect(client).toHaveProperty("checked", false);
    expect(screen.getByLabelText(m.waitlist_email_label()).getAttribute("type")).toBe("email");
    expect(screen.getByLabelText(m.waitlist_city_label()).getAttribute("maxlength")).toBe("120");
  });

  it("hides the honeypot from people and keyboards", () => {
    using _form = renderForm({ pending: false, status: null });

    const honeypot = document.querySelector<HTMLInputElement>('input[name="website"]');
    expect(honeypot?.tabIndex).toBe(-1);
    expect(honeypot?.closest("[aria-hidden]")).not.toBeNull();
  });

  it("hands the filled-in form to onSubmit instead of posting", () => {
    using form = renderForm({ pending: false, status: null });

    fireEvent.click(screen.getByRole("radio", { name: new RegExp(m.waitlist_role_client()) }));
    fireEvent.change(screen.getByLabelText(m.waitlist_email_label()), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText(m.waitlist_city_label()), {
      target: { value: "Umeå" },
    });
    fireEvent.click(screen.getByRole("button", { name: m.waitlist_submit() }));

    expect(form.onSubmit).toHaveBeenCalledOnce();
    const data = form.onSubmit.mock.calls[0]?.[0];
    expect(Object.fromEntries(data?.entries() ?? [])).toStrictEqual({
      city: "Umeå",
      email: "ada@example.com",
      role: "client",
      website: "",
    });
  });

  it("is busy while the submit is on its way", () => {
    using _form = renderForm({ pending: true, status: null });

    const button = screen.getByRole("button", { name: m.waitlist_submitting() });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("aria-busy")).toBe("true");
  });

  it.each([
    { label: m.waitlist_email_label(), message: m.waitlist_error_email(), status: "invalidEmail" },
    { label: m.waitlist_city_label(), message: m.waitlist_error_city(), status: "invalidCity" },
  ] as const)("marks the field for $status", (row) => {
    using _form = renderForm({ pending: false, status: row.status });

    const input = screen.getByLabelText(row.label);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe(row.message);
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
  });

  it("says when the join didn't go through", () => {
    using _form = renderForm({ pending: false, status: "failed" });

    expect(screen.getByRole("alert").textContent).toBe(m.waitlist_error_failed());
  });

  it.each([
    { body: m.waitlist_joined_body(), status: "joined", title: m.waitlist_joined_title() },
    { body: m.waitlist_already_body(), status: "alreadyJoined", title: m.waitlist_already_title() },
  ] as const)("stamps the entry once $status, with a way to add another", async (row) => {
    using _view = await renderWithRouter(
      <WaitlistSection
        action="/"
        defaultRole="coach"
        onSubmit={() => {}}
        pending={false}
        status={row.status}
      />,
    );

    const done = screen.getByRole("status");
    expect(done.textContent).toContain(row.title);
    expect(done.textContent).toContain(row.body);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: m.waitlist_again() }).getAttribute("href")).toBe(
      "/#waitlist",
    );
  });
});
