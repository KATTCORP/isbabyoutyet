// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { INVALID_INVITE_CODE } from "@marvetta/backend/src/coachInvite";
import { TIME_ZONE_HINT_HEADER } from "@marvetta/backend/src/timeZone";

import { api } from "@marvetta/backend/convex/_generated/api";

import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { localeCookieResource, renderApp } from "@/test/renderApp";
import { authError, stubAuthServerResource } from "@/test/stubAuthServer";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function signUp(inviteCode: string) {
  fill(m.name_label(), "Sophie");
  fill(m.email_label(), "sophie@example.com");
  fill(m.password_label(), "password123");
  fill(m.invite_code_label(), inviteCode);
  fireEvent.click(screen.getByRole("button", { name: m.sign_up_button() }));
}

test("the sign-up page asks for an invite code", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/auth/signup", session });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.signup_title());
  const inviteCode = screen.getByLabelText<HTMLInputElement>("Invite code");
  expect(inviteCode.value).toBe("");
  expect(inviteCode.getAttribute("autocomplete")).toBe("off");
  await vi.waitFor(() => {
    expect(document.title).toBe(m.auth_meta_signup());
  });
});

test("a rejected invite code reads as the catalog message, and the coach stays put", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  using server = stubAuthServerResource(() => authError(INVALID_INVITE_CODE, 403));
  await using app = await renderApp({ initialEntry: "/auth/signup", session });

  signUp("wrong-code");

  expect(await screen.findByText("That invite code isn't valid.")).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/auth/signup");
  expect(server.requests).toHaveLength(1);
  expect(server.requests[0]?.body).toMatchObject({ inviteCode: "wrong-code" });
  expect(session.setAuth).not.toHaveBeenCalled();
});

test("in Swedish, the invite field and its rejection are in Swedish", async () => {
  using _locale = localeCookieResource("sv");
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  using _server = stubAuthServerResource(() => authError(INVALID_INVITE_CODE, 403));
  await using _app = await renderApp({ initialEntry: "/auth/signup", session });

  expect(document.documentElement.getAttribute("lang")).toBe("sv");
  expect(screen.getByLabelText("Inbjudningskod")).toBeTruthy();

  signUp("fel-kod");

  expect(await screen.findByText("Inbjudningskoden är inte giltig.")).toBeTruthy();
});

test("a valid invite creates the account, sends the time zone and opens onboarding", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  session.answer(api.studios.mine, () => []);
  using server = stubAuthServerResource(() =>
    Response.json({ convexToken: "jwt-from-sign-up", token: "session" }),
  );
  await using app = await renderApp({ initialEntry: "/auth/signup", session });

  signUp(" dev-invite ");

  expect(
    await screen.findByRole("heading", { level: 1, name: m.onboarding_title({ name: "Sophie" }) }),
  ).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/studio/new");
  expect(server.requests.map((request) => request.body)).toStrictEqual([
    {
      email: "sophie@example.com",
      inviteCode: "dev-invite",
      name: "Sophie",
      password: "password123",
    },
  ]);
  const init = server.fetchMock.mock.calls[0]?.[1];
  expect(new Headers(init?.headers).get(TIME_ZONE_HINT_HEADER)).toBeTruthy();
});
