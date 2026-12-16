// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { DEMO_COACHES } from "@marvetta/backend/src/seedCredentials";
import { LoginView, type Credentials } from "@/components/auth/login-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("the login form starts empty and links to reset and sign-up", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>();
  using _view = await renderWithRouter(<LoginView demoLogin={false} onSignIn={onSignIn} />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.login_title());
  expect(screen.getByLabelText<HTMLInputElement>(m.email_label()).value).toBe("");
  expect(screen.getByRole("link", { name: m.forgot_password_link() }).getAttribute("href")).toBe(
    "/auth/forgot-password",
  );
  expect(screen.getByRole("link", { name: m.create_account_link() }).getAttribute("href")).toBe(
    "/auth/signup",
  );
});

test("submitting hands the trimmed credentials to the sign-in flow", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<LoginView demoLogin={false} onSignIn={onSignIn} />);

  fill(m.email_label(), "  sophie@example.com ");
  fill(m.password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.sign_in_button() }));

  await vi.waitFor(() => {
    expect(onSignIn).toHaveBeenCalledWith({
      email: "sophie@example.com",
      password: "password123",
    });
  });
});

test("an invalid email is caught before the request", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>();
  using _view = await renderWithRouter(<LoginView demoLogin={false} onSignIn={onSignIn} />);

  fill(m.email_label(), "not-an-email");
  fill(m.password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.sign_in_button() }));

  expect(await screen.findByText(m.validation_email_invalid())).toBeTruthy();
  expect(onSignIn).not.toHaveBeenCalled();
});

test("production builds show no test-account picker", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>();
  using _view = await renderWithRouter(<LoginView demoLogin={false} onSignIn={onSignIn} />);

  expect(screen.queryByLabelText(m.demo_account_label())).toBeNull();
});

test("picking a test coach fills in the form and signs in as them", async () => {
  const onSignIn = vi.fn<(values: Credentials) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<LoginView demoLogin onSignIn={onSignIn} />);
  const coach = DEMO_COACHES[1];

  const picker = screen.getByLabelText<HTMLSelectElement>(m.demo_account_label());
  expect([...picker.options].map((option) => option.textContent)).toStrictEqual([
    m.demo_account_placeholder(),
    ...DEMO_COACHES.map((item) => item.label),
  ]);
  fireEvent.change(picker, { target: { value: coach.email } });

  await vi.waitFor(() => {
    expect(onSignIn).toHaveBeenCalledWith({ email: coach.email, password: coach.password });
  });
  expect(screen.getByLabelText<HTMLInputElement>(m.email_label()).value).toBe(coach.email);
});
