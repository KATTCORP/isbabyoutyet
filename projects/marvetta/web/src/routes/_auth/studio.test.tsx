// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { renderApp } from "@/test/renderApp";
import { authError, stubAuthServerResource } from "@/test/stubAuthServer";

test("the studio greets the signed-in coach", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  await using _app = await renderApp({ initialEntry: "/studio", session });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.studio_title());
  expect(screen.getByText(m.studio_signed_in_as({ name: "Sophie" }))).toBeTruthy();
  expect(screen.getByText("sophie@example.com")).toBeTruthy();
  await vi.waitFor(() => {
    expect(document.title).toBe(m.studio_meta_title());
  });
});

test("signed out, the studio sends the visitor to login and back after", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using app = await renderApp({ initialEntry: "/studio", session });

  expect(app.router.state.location.pathname).toBe("/auth/login");
  expect(app.router.state.location.search).toEqual({ redirect: "/studio" });
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.login_title());
});

test("signing out waits for Convex to drop the identity, then goes home", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  using server = stubAuthServerResource(() => Response.json({ success: true }));
  await using app = await renderApp({ initialEntry: "/studio", session });

  fireEvent.click(screen.getByRole("button", { name: m.sign_out_button() }));

  expect(await screen.findByRole("heading", { level: 1, name: m.pitch() })).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/");
  expect(server.requests.map((request) => request.path)).toEqual(["/sign-out"]);
  expect(session.clearAuth).toHaveBeenCalledOnce();
});

test("a failed sign-out keeps the coach in the studio and says so", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  using _server = stubAuthServerResource(() => authError("INTERNAL_SERVER_ERROR", 500));
  await using app = await renderApp({ initialEntry: "/studio", session });

  fireEvent.click(screen.getByRole("button", { name: m.sign_out_button() }));

  expect(await screen.findByText(m.sign_out_failed())).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/studio");
  expect(session.clearAuth).not.toHaveBeenCalled();
});
