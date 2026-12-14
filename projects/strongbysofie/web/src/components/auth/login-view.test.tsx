// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { LoginView, type Credentials } from "@/components/auth/login-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("the login form starts empty and links to password reset, not sign-up", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>();
  using _view = await renderWithRouter(<LoginView onSignIn={onSignIn} />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.auth_login_title());
  expect(screen.getByLabelText<HTMLInputElement>(m.auth_email_label()).value).toBe("");
  expect(
    screen.getByRole("link", { name: m.auth_forgot_password_link() }).getAttribute("href"),
  ).toBe("/auth/forgot-password");
  expect(screen.queryByRole("link", { name: m.auth_create_account_link() })).toBeNull();
});

test("submitting hands the trimmed credentials to the sign-in flow", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<LoginView onSignIn={onSignIn} />);

  fill(m.auth_email_label(), "  sofie@example.com ");
  fill(m.auth_password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_in_button() }));

  await vi.waitFor(() => {
    expect(onSignIn).toHaveBeenCalledWith({
      email: "sofie@example.com",
      password: "password123",
    });
  });
});

test("an invalid email is caught before the request", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>();
  using _view = await renderWithRouter(<LoginView onSignIn={onSignIn} />);

  fill(m.auth_email_label(), "not-an-email");
  fill(m.auth_password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_in_button() }));

  expect(await screen.findByText(m.auth_validation_email_invalid())).toBeTruthy();
  expect(onSignIn).not.toHaveBeenCalled();
});
