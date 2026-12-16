// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { launchAttributes } from "@/lib/launch-state";
import type { LaunchState } from "@/lib/launch-gate";
import { m } from "@/paraglide/messages";
import { fakeConvexSessionResource, SOPHIE } from "@/test/fakeConvexSession";
import { localeCookieResource, renderApp } from "@/test/renderApp";

/** What the server would have rendered onto `<html>` (renderApp clears it). */
function serverRendered(launch: LaunchState) {
  for (const [name, value] of Object.entries(launchAttributes(launch))) {
    document.documentElement.setAttribute(name, value);
  }
}

test("/early-access asks for the code, and isn't indexed", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/early-access", session });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.early_access_title());
  expect(screen.getByLabelText(m.early_access_code_label())).toBeTruthy();
  await vi.waitFor(() => {
    expect(document.title).toBe(m.early_access_meta_title());
  });
  expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
});

test("a wrong code comes back as an error", async () => {
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/early-access?status=wrong", session });

  expect(screen.getByRole("alert").textContent).toBe(m.early_access_wrong());
});

test("an unlocked browser sees that it's in, and keeps it across a language switch", async () => {
  using _locale = localeCookieResource("en-GB");
  serverRendered({ gated: true, unlocked: true });
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/early-access?status=unlocked", session });

  expect(screen.getByRole("status").textContent).toContain(m.early_access_unlocked_title());

  fireEvent.click(screen.getByRole("button", { name: "Svenska" }));

  expect(await screen.findByRole("button", { name: "Lås igen" })).toBeTruthy();
});

test("?status=unlocked alone doesn't claim access the server didn't see", async () => {
  serverRendered({ gated: true, unlocked: false });
  await using session = fakeConvexSessionResource({ profile: SOPHIE, signedIn: false });
  await using _app = await renderApp({ initialEntry: "/early-access?status=unlocked", session });

  expect(screen.getByLabelText(m.early_access_code_label())).toBeTruthy();
});
