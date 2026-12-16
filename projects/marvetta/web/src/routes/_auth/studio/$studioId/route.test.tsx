// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { localeCookieResource, renderApp } from "@/test/renderApp";
import { authError, stubAuthServerResource } from "@/test/stubAuthServer";
import { answerStudio, fixedClockResource, STUDIO_ID, studioWorld } from "@/test/studioFixtures";

function studioSession() {
  const session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: true });
  answerStudio(session, studioWorld());
  return session;
}

async function openAccountMenu() {
  fireEvent.click(screen.getAllByRole("button", { name: m.shell_account() })[0]!);
  return screen.findByRole("menu");
}

test("signing out waits for Convex to drop the identity, then goes home", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  using server = stubAuthServerResource(() => Response.json({ success: true }));
  await using app = await renderApp({ initialEntry: `/studio/${STUDIO_ID}`, session });

  await openAccountMenu();
  fireEvent.click(screen.getByRole("menuitem", { name: m.sign_out_button() }));

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: `${m.mk_hero_title_start()} ${m.mk_hero_title_em()}${m.mk_hero_title_end()}`,
    }),
  ).toBeTruthy();
  expect(app.router.state.location.pathname).toBe("/");
  expect(server.requests.map((request) => request.path)).toEqual(["/sign-out"]);
  expect(session.clearAuth).toHaveBeenCalledOnce();
});

test("a failed sign-out keeps the coach in the studio and says so", async () => {
  using _clock = fixedClockResource();
  await using session = studioSession();
  using _server = stubAuthServerResource(() => authError("INTERNAL_SERVER_ERROR", 500));
  await using app = await renderApp({ initialEntry: `/studio/${STUDIO_ID}`, session });

  await openAccountMenu();
  fireEvent.click(screen.getByRole("menuitem", { name: m.sign_out_button() }));

  expect(await screen.findByText(m.sign_out_failed())).toBeTruthy();
  expect(app.router.state.location.pathname).toBe(`/studio/${STUDIO_ID}`);
  expect(session.clearAuth).not.toHaveBeenCalled();
});

test("the account menu switches the app to Swedish in place", async () => {
  using _clock = fixedClockResource();
  using _english = localeCookieResource("en-GB");
  await using session = studioSession();
  await using _app = await renderApp({ initialEntry: `/studio/${STUDIO_ID}`, session });

  await openAccountMenu();
  fireEvent.click(screen.getByRole("menuitemradio", { name: m.locale_sv() }));

  await vi.waitFor(() => {
    expect(getLocale()).toBe("sv");
  });
  expect(await screen.findAllByText("Översikt")).toHaveLength(2);
});
