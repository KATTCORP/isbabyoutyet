// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ENHANCED_SUBMIT_HEADER } from "@/lib/waitlist-form";
import { m } from "@/paraglide/messages";
import { cookieName } from "@/paraglide/runtime";
import { localeCookieResource, renderApp } from "@/test/renderApp";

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

test("the front page is the coming-soon page with the start list, and the only indexable page", async () => {
  await using _app = await renderApp("/");

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.pitch());
  expect(screen.getByRole("region", { name: m.waitlist_title() })).toBeTruthy();
  await vi.waitFor(() => {
    expect(robotsMeta()).toBe("index, follow");
  });
});

test("joining from the page posts with fetch and shows the result in place", async () => {
  using fetch = fetchResource("joined");
  await using app = await renderApp("/");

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
    await using _app = await renderApp("/?waitlist=invalidCity");
    expect(screen.getByRole("alert").textContent).toBe(m.waitlist_error_city());
  }
  await using _app = await renderApp("/?waitlist=bogus");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("button", { name: m.waitlist_submit() })).toBeTruthy();
});

test("switching to Swedish re-renders the page in place and remembers the choice", async () => {
  using _locale = localeCookieResource("en-GB");
  await using app = await renderApp("/");

  fireEvent.click(screen.getByRole("button", { name: "Svenska" }));

  expect(
    await screen.findByRole("heading", { level: 2, name: "Ställ dig på startlistan" }),
  ).toBeTruthy();
  expect(document.documentElement.getAttribute("lang")).toBe("sv");
  expect(document.cookie).toContain(`${cookieName}=sv`);
  expect(app.router.state.location.pathname).toBe("/");
});

test("every other page, the not-found page included, is noindex", async () => {
  await using _app = await renderApp("/no-such-page");

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.not_found_title());
  await vi.waitFor(() => {
    expect(robotsMeta()).toBe("noindex");
  });
});
