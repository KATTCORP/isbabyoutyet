// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { SignupView } from "@/components/auth/signup-view";
import type { NewCoachAccount } from "@/lib/auth-client";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillAccount() {
  fill(m.name_label(), "Sophie");
  fill(m.email_label(), "sophie@example.com");
  fill(m.password_label(), "password123");
}

test("the sign-up form asks for an invite code and links back to sign-in", async () => {
  using _view = await renderWithRouter(<SignupView onSignUp={vi.fn()} />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.signup_title());
  expect(screen.getByLabelText<HTMLInputElement>(m.invite_code_label()).value).toBe("");
  expect(screen.getByRole("link", { name: m.sign_in_link() }).getAttribute("href")).toBe(
    "/auth/login",
  );
});

test("submitting hands the account and the invite code to the sign-up flow", async () => {
  const onSignUp = vi.fn<(values: NewCoachAccount) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<SignupView onSignUp={onSignUp} />);

  fillAccount();
  fill(m.invite_code_label(), " dev-invite ");
  fireEvent.click(screen.getByRole("button", { name: m.sign_up_button() }));

  await vi.waitFor(() => {
    expect(onSignUp).toHaveBeenCalledWith({
      email: "sophie@example.com",
      inviteCode: "dev-invite",
      name: "Sophie",
      password: "password123",
    });
  });
});

test("a missing invite code or short password is caught before the request", async () => {
  const onSignUp = vi.fn<(values: NewCoachAccount) => Promise<void>>();
  using _view = await renderWithRouter(<SignupView onSignUp={onSignUp} />);

  fillAccount();
  fill(m.password_label(), "short");
  fireEvent.click(screen.getByRole("button", { name: m.sign_up_button() }));

  expect(await screen.findByText(m.validation_invite_code_required())).toBeTruthy();
  expect(screen.getByText(m.validation_password_too_short())).toBeTruthy();
  expect(onSignUp).not.toHaveBeenCalled();
});
