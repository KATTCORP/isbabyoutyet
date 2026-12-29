// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://app.test/booking/SECRETTOKEN?from=%2Fbooking%2FSECRETTOKEN" }
import {
  captureException,
  flush,
  getActiveSpan,
  getRootSpan,
  startSpan,
} from "@sentry/tanstackstart-react";
import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { expect, test } from "vitest";
import { addRouterTracing, initBrowserSentry } from "./browser.js";
import { readEnvelopes, recordEnvelopes, redactTestUrls } from "./test/sentEnvelopes.js";

/** Ends the page's or navigation's own span, which else waits for the page to go quiet. */
function endPageSpan() {
  const active = getActiveSpan();
  if (active !== undefined) {
    getRootSpan(active).end();
  }
}

test("a page load and a navigation send their spans and errors without the secrets in the URL", async () => {
  initBrowserSentry({
    dsn: "https://public@example.invalid/1",
    environment: "production",
    redact: redactTestUrls,
    release: "abc123",
  });
  const sent = recordEnvelopes();
  const root = createRootRoute();
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: "/booking/$token" }),
      createRoute({ getParentRoute: () => root, path: "/calendar/admin/{$token}.ics" }),
      createRoute({ getParentRoute: () => root, path: "/baby/$publicId" }),
    ]),
  });
  addRouterTracing(router);

  await router.load();
  startSpan({ attributes: { attempt: 3 }, name: "load /booking/SECRETTOKEN" }, () => {
    captureException(new Error("failed at /booking/SECRETTOKEN"));
  });
  endPageSpan();
  for (const href of ["/calendar/admin/SECRETTOKEN.ics", "/baby/astrid-2027"]) {
    await router.navigate({ href });
    endPageSpan();
  }
  await flush(1000);

  expect(sent.join("\n")).not.toMatch(/SECRETTOKEN|astrid/);
  const { spans, types } = readEnvelopes(sent);
  expect([...types]).toEqual(expect.arrayContaining(["event", "session", "span"]));
  const pages = spans.filter((span) => span.is_segment);
  expect(
    pages.map((span) => [span.attributes["sentry.op"]?.value, span.attributes["url.path"]?.value]),
  ).toEqual([
    ["pageload", "/booking/[hidden]"],
    ["navigation", "/calendar/admin/[hidden].ics"],
    ["navigation", "/baby/[hidden]"],
  ]);
  // The router's own attributes hold the bare parameter, which no `redact` could know.
  expect(pages[0]?.attributes["params.token"]).toEqual({ type: "string", value: "[parameter]" });
  expect(pages[0]?.attributes["url.path.parameter.token"]?.value).toBe("[parameter]");
  expect(pages[2]?.attributes["params.publicId"]?.value).toBe("[parameter]");
  const child = spans.find((span) => span.name === "load /booking/[hidden]");
  expect(child?.parent_span_id).toBe(pages[0]?.span_id);
  expect(child?.attributes["attempt"]).toEqual({ type: "integer", value: 3 });
});
