// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { DEMO_ADMIN } from "@strongbysofie/backend/src/seedCredentials";

import { LoginView, type Credentials } from "@/components/auth/login-view";
import { AuthError } from "@/lib/auth-error";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("without the demo login, the form starts empty and links to password reset, not sign-up", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>();
  using _view = await renderWithRouter(<LoginView demoLoginEnabled={false} onSignIn={onSignIn} />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.auth_login_title());
  expect(screen.getByLabelText<HTMLInputElement>(m.auth_email_label()).value).toBe("");
  expect(
    screen.getByRole("link", { name: m.auth_forgot_password_link() }).getAttribute("href"),
  ).toBe("/auth/forgot-password");
  expect(screen.queryByRole("link", { name: m.auth_create_account_link() })).toBeNull();
  expect(screen.queryByText(m.auth_demo_login_hint({ email: DEMO_ADMIN.email }))).toBeNull();
});

test("Tab goes from the email field to the password field, and only then to the reset link", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>();
  using _view = await renderWithRouter(<LoginView demoLoginEnabled={false} onSignIn={onSignIn} />);

  const form = screen.getByLabelText(m.auth_email_label()).closest("form");
  const tabStops = Array.from(form?.querySelectorAll("input, a[href], button") ?? []);

  expect(tabStops.indexOf(screen.getByLabelText(m.auth_password_label()))).toBe(
    tabStops.indexOf(screen.getByLabelText(m.auth_email_label())) + 1,
  );
  expect(
    tabStops.indexOf(screen.getByRole("link", { name: m.auth_forgot_password_link() })),
  ).toBeGreaterThan(tabStops.indexOf(screen.getByLabelText(m.auth_password_label())));
});

test("with the demo login, the form starts filled in with the demo admin and signs it in", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<LoginView demoLoginEnabled onSignIn={onSignIn} />);

  expect(screen.getByText(m.auth_demo_login_hint({ email: DEMO_ADMIN.email }))).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>(m.auth_email_label()).value).toBe(
    DEMO_ADMIN.email,
  );
  expect(screen.getByLabelText<HTMLInputElement>(m.auth_password_label()).value).toBe(
    DEMO_ADMIN.password,
  );

  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_in_button() }));

  await vi.waitFor(() => {
    expect(onSignIn).toHaveBeenCalledWith({
      email: DEMO_ADMIN.email,
      password: DEMO_ADMIN.password,
    });
  });
});

test("submitting hands the trimmed credentials to the sign-in flow", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<LoginView demoLoginEnabled={false} onSignIn={onSignIn} />);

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
  using _view = await renderWithRouter(<LoginView demoLoginEnabled={false} onSignIn={onSignIn} />);

  fill(m.auth_email_label(), "not-an-email");
  fill(m.auth_password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_in_button() }));

  expect(await screen.findByText(m.auth_validation_email_invalid())).toBeTruthy();
  expect(onSignIn).not.toHaveBeenCalled();
});

test("a refused sign-in shows why as a toast", async () => {
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  const onSignIn = vi
    .fn<(values: Credentials) => Promise<void>>()
    .mockRejectedValue(new AuthError(m.auth_error_credentials()));
  using _view = await renderWithRouter(<LoginView demoLoginEnabled onSignIn={onSignIn} />);

  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_in_button() }));

  await vi.waitFor(() => {
    expect(failed).toHaveBeenCalledWith(m.auth_error_credentials());
  });
});

test("a sign-in that fails for another reason shows the generic toast", async () => {
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  const onSignIn = vi
    .fn<(values: Credentials) => Promise<void>>()
    .mockRejectedValue(new TypeError("Failed to fetch"));
  using _view = await renderWithRouter(<LoginView demoLoginEnabled onSignIn={onSignIn} />);

  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_in_button() }));

  await vi.waitFor(() => {
    expect(failed).toHaveBeenCalledWith(m.form_submit_failed());
  });
});
