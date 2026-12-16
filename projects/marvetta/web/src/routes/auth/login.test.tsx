// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import { api } from "@marvetta/backend/convex/_generated/api";
import { authError, stubAuthServerResource } from "@/test/stubAuthServer";

/** Sophie, signed out, without a studio yet. */
function noStudioSession() {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  session.answer(api.studios.mine, () => []);
  return session;
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function signIn() {
  fill(m.email_label(), "sophie@example.com");
  fill(m.password_label(), "password123");
  fireEvent.click(screen.getByRole("button", { name: m.sign_in_button() }));
}

test("the login page is titled and kept out of search results", async () => {
  await using session = noStudioSession();
  await using _app = await renderApp({ initialEntry: "/auth/login", session });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.login_title());
  await vi.waitFor(() => {
    expect(document.title).toBe(m.auth_meta_login());
  });
  expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
    "noindex, nofollow",
  );
});

test("signing in waits for the coach's identity, then opens the studio", async () => {
  await using session = noStudioSession();
  using server = stubAuthServerResource(() =>
    Response.json({ convexToken: "jwt-from-sign-in", redirect: false, token: "session" }),
  );
  await using app = await renderApp({ initialEntry: "/auth/login", session });

  signIn();

  // Sophie has no studio yet, so the studio sends her to onboarding.
  expect(
    await screen.findByRole("heading", { level: 1, name: m.onboarding_title({ name: "Sophie" }) }),
  ).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/studio/new");
  expect(server.requests.map((request) => request.path)).toEqual(["/sign-in/email"]);
  expect(server.requests[0]?.body).toStrictEqual({
    email: "sophie@example.com",
    password: "password123",
    rememberMe: true,
  });
  // The sign-in response's JWT authenticates Convex without a token round trip.
  expect(session.setAuth).toHaveBeenCalledOnce();
});

test("after signing in, the coach returns to the page the guard sent them from", async () => {
  await using session = noStudioSession();
  using _server = stubAuthServerResource(() => Response.json({ convexToken: "jwt" }));
  await using app = await renderApp({
    initialEntry: "/auth/login?redirect=%2Fstudio%2Fnew%3Ffrom%3Dinvite",
    session,
  });

  signIn();

  await vi.waitFor(() => {
    expect(app.router.state.location.href).toBe("/studio/new?from=invite");
  });
});

test("a login redirect off the site lands in the studio (onboarding, without one) instead", async () => {
  await using session = noStudioSession();
  using _server = stubAuthServerResource(() => Response.json({ convexToken: "jwt" }));
  await using app = await renderApp({
    initialEntry: "/auth/login?redirect=%2F%2Fevil.example",
    session,
  });

  signIn();

  await vi.waitFor(() => {
    expect(app.router.state.location.href).toBe("/studio/new");
  });
});

test("wrong credentials show the catalog message and stay on the page", async () => {
  await using session = noStudioSession();
  using _server = stubAuthServerResource(() => authError("INVALID_EMAIL_OR_PASSWORD", 401));
  await using app = await renderApp({ initialEntry: "/auth/login", session });

  signIn();

  expect(await screen.findByText(m.auth_error_credentials())).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/auth/login");
  expect(session.setAuth).not.toHaveBeenCalled();
});
