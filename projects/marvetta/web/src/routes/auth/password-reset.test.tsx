// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import { authError, stubAuthServerResource } from "@/test/stubAuthServer";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function signedOut() {
  return fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
}

test("requesting a reset link emails it, then says the same for any address", async () => {
  await using session = signedOut();
  using server = stubAuthServerResource(() => Response.json({ status: true }));
  await using app = await renderApp({ initialEntry: "/auth/forgot-password", session });

  fill(m.email_label(), "sophie@example.com");
  fireEvent.click(screen.getByRole("button", { name: m.send_reset_link_button() }));

  expect(await screen.findByText(m.forgot_sent_body())).toBeTruthy();
  expect(app.router.state.location.search).toEqual({ sent: "1" });
  expect(server.requests).toStrictEqual([
    {
      body: {
        email: "sophie@example.com",
        redirectTo: "https://example.test/auth/reset-password",
      },
      path: "/request-password-reset",
      url: "https://example.test/api/auth/request-password-reset",
    },
  ]);
  expect(document.title).toBe(m.auth_meta_forgot_password());
});

test("reloading the sent page keeps the confirmation", async () => {
  await using session = signedOut();
  await using _app = await renderApp({ initialEntry: "/auth/forgot-password?sent=1", session });

  expect(screen.getByText(m.forgot_sent_body())).toBeTruthy();
  expect(screen.queryByLabelText(m.email_label())).toBeNull();
});

test("a failed reset request keeps the form and says so", async () => {
  await using session = signedOut();
  using _server = stubAuthServerResource(() => authError("INTERNAL_SERVER_ERROR", 500));
  await using app = await renderApp({ initialEntry: "/auth/forgot-password", session });

  fill(m.email_label(), "sophie@example.com");
  fireEvent.click(screen.getByRole("button", { name: m.send_reset_link_button() }));

  expect(await screen.findByText(m.reset_request_failed())).toBeTruthy();
  expect(app.router.state.location.search).toEqual({});
});

test("the link from the email sets the new password, then goes to login", async () => {
  await using session = signedOut();
  using server = stubAuthServerResource(() => Response.json({ status: true }));
  await using app = await renderApp({
    initialEntry: "/auth/reset-password?token=reset-token",
    session,
  });

  fill(m.new_password_label(), "new-password-1");
  fill(m.confirm_password_label(), "new-password-1");
  fireEvent.click(screen.getByRole("button", { name: m.update_password_button() }));

  await vi.waitFor(() => {
    expect(app.router.state.location.pathname).toBe("/auth/login");
  });
  expect(server.requests.map((request) => [request.path, request.body])).toStrictEqual([
    ["/reset-password", { newPassword: "new-password-1", token: "reset-token" }],
  ]);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.login_title());
});

test("an expired token rejected on submit reads as an invalid link", async () => {
  await using session = signedOut();
  using _server = stubAuthServerResource(() => authError("INVALID_TOKEN", 400));
  await using app = await renderApp({
    initialEntry: "/auth/reset-password?token=used-token",
    session,
  });

  fill(m.new_password_label(), "new-password-1");
  fill(m.confirm_password_label(), "new-password-1");
  fireEvent.click(screen.getByRole("button", { name: m.update_password_button() }));

  expect(await screen.findByText(m.reset_link_invalid())).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/auth/reset-password");
});

test("a link Better Auth marked invalid offers a new one, even with a token", async () => {
  await using session = signedOut();
  await using _app = await renderApp({
    initialEntry: "/auth/reset-password?error=INVALID_TOKEN&token=used-token",
    session,
  });

  expect(screen.getByText(m.reset_link_invalid())).toBeTruthy();
  expect(screen.queryByLabelText(m.new_password_label())).toBeNull();
  expect(screen.getByRole("link", { name: m.request_another_link() }).getAttribute("href")).toBe(
    "/auth/forgot-password",
  );
  await vi.waitFor(() => {
    expect(document.title).toBe(m.auth_meta_reset_password());
  });
});
