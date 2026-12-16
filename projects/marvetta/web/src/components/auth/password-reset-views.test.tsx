// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ForgotPasswordView } from "@/components/auth/forgot-password-view";
import { ResetPasswordView } from "@/components/auth/reset-password-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("forgot password sends the email to the reset flow", async () => {
  const onRequestReset = vi
    .fn<(values: { email: string }) => Promise<void>>()
    .mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <ForgotPasswordView onRequestReset={onRequestReset} sent={false} />,
  );

  fill(m.email_label(), "sophie@example.com");
  fireEvent.click(screen.getByRole("button", { name: m.send_reset_link_button() }));

  await vi.waitFor(() => {
    expect(onRequestReset).toHaveBeenCalledWith({ email: "sophie@example.com" });
  });
});

test("once sent, forgot password says the same whether or not the account exists", async () => {
  using _view = await renderWithRouter(<ForgotPasswordView onRequestReset={vi.fn()} sent />);

  expect(screen.getByText(m.forgot_sent_body())).toBeTruthy();
  expect(screen.queryByLabelText(m.email_label())).toBeNull();
  expect(screen.getByRole("link", { name: m.back_to_sign_in() }).getAttribute("href")).toBe(
    "/auth/login",
  );
});

test("reset password needs matching passwords", async () => {
  const onResetPassword = vi
    .fn<(values: { password: string }) => Promise<void>>()
    .mockResolvedValue(undefined);
  using _view = await renderWithRouter(<ResetPasswordView onResetPassword={onResetPassword} />);

  fill(m.new_password_label(), "new-password-1");
  fill(m.confirm_password_label(), "new-password-2");
  fireEvent.click(screen.getByRole("button", { name: m.update_password_button() }));
  expect(await screen.findByText(m.validation_passwords_do_not_match())).toBeTruthy();
  expect(onResetPassword).not.toHaveBeenCalled();

  fill(m.confirm_password_label(), "new-password-1");
  fireEvent.click(screen.getByRole("button", { name: m.update_password_button() }));
  await vi.waitFor(() => {
    expect(onResetPassword).toHaveBeenCalledWith(
      expect.objectContaining({ password: "new-password-1" }),
    );
  });
});

test("a reset link without a valid token offers a new one", async () => {
  using _view = await renderWithRouter(<ResetPasswordView onResetPassword={null} />);

  expect(screen.getByText(m.reset_link_invalid())).toBeTruthy();
  expect(screen.getByRole("link", { name: m.request_another_link() }).getAttribute("href")).toBe(
    "/auth/forgot-password",
  );
});
