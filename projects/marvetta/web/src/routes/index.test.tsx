// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { api } from "@marvetta/backend/convex/_generated/api";

import type { LaunchState } from "@/lib/launch-gate";
import { launchAttributes } from "@/lib/launch-state";
import { ENHANCED_SUBMIT_HEADER } from "@/lib/waitlist-form";
import { m } from "@/paraglide/messages";
import { cookieName } from "@/paraglide/runtime";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { localeCookieResource, renderApp } from "@/test/renderApp";

/** What the server would have rendered onto `<html>` (renderApp clears it). */
function serverRendered(launch: LaunchState) {
  for (const [name, value] of Object.entries(launchAttributes(launch))) {
    document.documentElement.setAttribute(name, value);
  }
}

const GATED: LaunchState = { gated: true, unlocked: false };

function robotsMeta() {
  return document.querySelector('meta[name="robots"]')?.getAttribute("content");
}

/** Answers the page's own waitlist post with `status`, until disposed. */
function fetchResource(status: string) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    Response.json({ status }),
  );
  vi.stubGlobal("fetch", fetch);
  return Object.assign(fetch, {
    [Symbol.dispose]() {
      vi.unstubAllGlobals();
    },
  });
}

test("behind the gate, the front page is the coming-soon page with the start list, and indexable", async () => {
  serverRendered(GATED);
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/", session });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.pitch());
  expect(screen.getByRole("region", { name: m.waitlist_title() })).toBeTruthy();
  await vi.waitFor(() => {
    expect(robotsMeta()).toBe("index, follow");
  });
});

function metaContent(selector: string) {
  return document.querySelector(`meta[${selector}]`)?.getAttribute("content");
}

test("the head carries the page's language and its canonical address", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/", session });

  expect(document.documentElement.getAttribute("lang")).toBe("en-GB");
  await vi.waitFor(() => {
    expect(document.title).toBe(m.meta_title());
  });
  expect(metaContent('property="og:locale"')).toBe("en_GB");
  expect(metaContent('property="og:locale:alternate"')).toBe("sv_SE");
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://marvetta.com",
  );
});

test("past the gate, the front page is the marketing landing, ending in the start list", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/", session });

  expect(screen.getAllByRole("navigation", { name: m.mk_nav_label() }).length).toBeGreaterThan(0);
  expect(screen.queryByText(m.early_access_bar())).toBeNull();
  expect(screen.getByRole("region", { name: m.waitlist_title() })).toBeTruthy();
  await vi.waitFor(() => {
    expect(robotsMeta()).toBe("index, follow");
  });
});

test("with early access while gated, the site says it isn't public yet", async () => {
  serverRendered({ gated: true, unlocked: true });
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/", session });

  expect(screen.queryByText(m.early_access_bar())).not.toBeNull();
  expect(document.querySelector('a[href="/early-access"]')?.textContent).toBe(
    m.early_access_bar_manage(),
  );
});

test("joining from the page posts with fetch and shows the result in place", async () => {
  serverRendered(GATED);
  using fetch = fetchResource("joined");
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using app = await renderApp({ initialEntry: "/", session });

  fireEvent.change(screen.getByLabelText(m.waitlist_email_label()), {
    target: { value: "ada@example.com" },
  });
  fireEvent.change(screen.getByLabelText(m.waitlist_city_label()), {
    target: { value: "Luleå" },
  });
  fireEvent.click(screen.getByRole("button", { name: m.waitlist_submit() }));

  expect(await screen.findByText(m.waitlist_joined_title())).toBeTruthy();
  expect(app.router.state.location.search).toEqual({ waitlist: "joined" });
  expect(app.router.state.location.hash).toBe("waitlist");
  const [url, init] = fetch.mock.calls[0] ?? [];
  expect(url).toBe("/");
  expect(init?.headers).toMatchObject({ [ENHANCED_SUBMIT_HEADER]: "1" });
});

test("a form post's redirect shows its outcome; a stale status is ignored", async () => {
  {
    serverRendered(GATED);
    await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
    await using _app = await renderApp({ initialEntry: "/?waitlist=invalidCity", session });
    expect(screen.getByRole("alert").textContent).toBe(m.waitlist_error_city());
  }
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  serverRendered(GATED);
  await using _app = await renderApp({ initialEntry: "/?waitlist=bogus", session });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("button", { name: m.waitlist_submit() })).toBeTruthy();
});

test("switching to Swedish re-renders the page in place and remembers the choice", async () => {
  using _locale = localeCookieResource("en-GB");
  serverRendered(GATED);
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using app = await renderApp({ initialEntry: "/", session });

  fireEvent.click(screen.getByRole("button", { name: "Svenska" }));

  expect(
    await screen.findByRole("heading", { level: 2, name: "Ställ dig på startlistan" }),
  ).toBeTruthy();
  expect(document.documentElement.getAttribute("lang")).toBe("sv");
  expect(document.cookie).toContain(`${cookieName}=sv`);
  expect(app.router.state.location.pathname).toBe("/");
});

test("an unknown address shows the not-found page with a way home, noindex", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  // A single segment is a studio address: none lives here.
  session.answerPublic(api.publicStudio.page, () => null);
  // A single segment is a studio address: none lives here.
  session.answerPublic(api.publicStudio.page, () => null);
  await using _app = await renderApp({ initialEntry: "/no-such-page", session });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.site_not_found_title());
  expect(screen.getByRole("link", { name: m.site_not_found_home() }).getAttribute("href")).toBe(
    "/",
  );
  await vi.waitFor(() => {
    expect(robotsMeta()).toBe("noindex");
  });
});
