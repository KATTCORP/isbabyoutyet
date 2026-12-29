import { addEventProcessor, flush } from "@sentry/tanstackstart-react";
import type { Event } from "@sentry/tanstackstart-react";
import { expect, test } from "vitest";
import { captureError, initBrowserSentry, reportRouterError } from "./browser.js";

// The SDK keeps what it would send and sends nothing. It starts in the
// second test, so the first sees no client. Events may arrive in any order.
const sent: Array<Event> = [];

test("without a client (no DSN), reporting is a no-op", () => {
  expect(() => {
    captureError(new Error("offline"));
    reportRouterError(new Error("offline"), { componentStack: "" });
  }).not.toThrow();
});

test("an error the app caught itself, or the router caught, reaches Sentry", async () => {
  initBrowserSentry({
    dsn: "https://public@example.invalid/1",
    environment: "production",
    redact: (text) => text,
    release: "abc123",
  });
  // Runs after the SDK's own processors, `ignoreErrors` among them.
  addEventProcessor((event) => {
    sent.push(event);
    return null;
  });

  captureError(new TypeError("Failed to fetch"));
  reportRouterError(new Error("loader failed"), { componentStack: "" });
  await flush(1000);

  expect(sent.map((event) => event.exception?.values?.[0]?.value).toSorted()).toEqual([
    "Failed to fetch",
    "loader failed",
  ]);
});

test("errors from in-app browsers and extensions are dropped, similar ones of ours are not", async () => {
  sent.length = 0;

  captureError(new ReferenceError("Can't find variable: SCDynimacBridge"));
  captureError(new Error("Invalid call to runtime.sendMessage(). Tab not found."));
  captureError(new ReferenceError("Can't find variable: bookingForm"));
  captureError(new Error("Tab not found."));
  await flush(1000);

  expect(sent.map((event) => event.exception?.values?.[0]?.value).toSorted()).toEqual([
    "Can't find variable: bookingForm",
    "Tab not found.",
  ]);
});
