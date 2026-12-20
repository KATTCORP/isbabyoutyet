// @vitest-environment jsdom
import { documentSession } from "@workspace/ui-patterns/session";
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { SignupView } from "@/components/auth/signup-view";
import type { NewAccount } from "@/lib/auth-client";
import { AuthError } from "@/lib/auth-error";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("the sign-up form starts empty and links back to sign-in", async () => {
  using _view = await renderWithRouter(<SignupView onSignUp={vi.fn()} />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.auth_signup_title());
  expect(screen.getByLabelText<HTMLInputElement>(m.auth_name_label()).value).toBe("");
  expect(screen.getByRole("link", { name: m.auth_sign_in_link() }).getAttribute("href")).toBe(
    "/auth/login",
  );
});

test("submitting hands the trimmed account to the sign-up flow", async () => {
  const onSignUp = vi.fn<(values: NewAccount) => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(<SignupView onSignUp={onSignUp} />);

  fill(m.auth_name_label(), " Sofie ");
  fill(m.auth_email_label(), "sofie@example.com ");
  fill(m.auth_password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_up_button() }));

  await vi.waitFor(() => {
    expect(onSignUp).toHaveBeenCalledWith({
      email: "sofie@example.com",
      name: "Sofie",
      password: "password123",
    });
  });
});

test("a missing name or short password is caught before the request", async () => {
  const onSignUp = vi.fn<(values: NewAccount) => Promise<void>>();
  using _view = await renderWithRouter(<SignupView onSignUp={onSignUp} />);

  fill(m.auth_email_label(), "sofie@example.com");
  fill(m.auth_password_label(), "short");
  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_up_button() }));

  expect(await screen.findByText(m.auth_validation_name_required())).toBeTruthy();
  expect(screen.getByText(m.auth_validation_password_too_short())).toBeTruthy();
  expect(onSignUp).not.toHaveBeenCalled();
});

test("a refused sign-up keeps the draft, without the password; a successful one deletes it", async () => {
  const onSignUp = vi
    .fn<(values: NewAccount) => Promise<void>>()
    .mockRejectedValueOnce(new AuthError("That email is taken"))
    .mockResolvedValueOnce(undefined);
  using _view = await renderWithRouter(<SignupView onSignUp={onSignUp} />);

  fill(m.auth_name_label(), "Sofie");
  fill(m.auth_email_label(), "sofie@example.com");
  fill(m.auth_password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_up_button() }));
  await vi.waitFor(() => {
    expect(onSignUp).toHaveBeenCalledOnce();
  });
  await vi.waitFor(() => {
    expect(documentSession.getItem("form-draft:signup")).toContain("sofie@example.com");
  });
  // Past the save delay, the refused submit has not removed it.
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(documentSession.getItem("form-draft:signup")).toContain("sofie@example.com");
  expect(documentSession.getItem("form-draft:signup")).not.toContain("password123");

  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_up_button() }));
  await vi.waitFor(() => {
    expect(onSignUp).toHaveBeenCalledTimes(2);
  });
  await vi.waitFor(() => {
    expect(documentSession.getItem("form-draft:signup")).toBeNull();
  });
});

test("a sign-up that goes on to another page leaves no draft behind", async () => {
  // The real flow navigates once signed up; the form unmounts before it returns.
  const onSignUp = vi.fn<(values: NewAccount) => Promise<void>>();
  using view = await renderWithRouter(<SignupView onSignUp={onSignUp} />);
  onSignUp.mockImplementation(() => view.leave());

  fill(m.auth_name_label(), "Sofie");
  fill(m.auth_email_label(), "sofie@example.com");
  fill(m.auth_password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.auth_sign_up_button() }));

  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: m.auth_sign_up_button() })).toBeNull();
  });
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(documentSession.getItem("form-draft:signup")).toBeNull();
});
