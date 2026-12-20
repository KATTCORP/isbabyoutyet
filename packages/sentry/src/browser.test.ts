import { flush, init } from "@sentry/tanstackstart-react";
import type { ErrorEvent } from "@sentry/tanstackstart-react";
import { expect, test } from "vitest";
import { captureError, reportRouterError } from "./browser.js";

// The SDK keeps what it would send and sends nothing. `init` runs in the
// second test, so the first sees no client.
const sent: Array<ErrorEvent> = [];

test("without a client (no DSN), reporting is a no-op", () => {
  expect(() => {
    captureError(new Error("offline"));
    reportRouterError(new Error("offline"), { componentStack: "" });
  }).not.toThrow();
});

test("an error the app caught itself, or the router caught, reaches Sentry", async () => {
  init({
    beforeSend: (event) => {
      sent.push(event);
      return null;
    },
    dsn: "https://public@example.invalid/1",
  });

  captureError(new TypeError("Failed to fetch"));
  reportRouterError(new Error("loader failed"), { componentStack: "" });
  await flush(1000);

  expect(sent.map((event) => event.exception?.values?.[0]?.value)).toEqual([
    "Failed to fetch",
    "loader failed",
  ]);
});
