import { captureEvent, flush, init } from "@sentry/tanstackstart-react";
import type { ErrorEvent } from "@sentry/tanstackstart-react";
import { expect, test } from "vitest";
import { redactEvents } from "./redact.js";

test("an event is redacted before it is sent: its message, its breadcrumbs and its URL", async () => {
  const sent: Array<ErrorEvent> = [];
  init({
    // Keeps the event and sends nothing.
    beforeSend: (event) => {
      sent.push(event);
      return null;
    },
    dsn: "https://public@example.invalid/1",
  });
  redactEvents((json) => json.replaceAll("SECRET", "[hidden]"));

  captureEvent({
    breadcrumbs: [{ data: { to: "/booking/SECRET" } }],
    message: "failed at /booking/SECRET",
    request: { url: "https://example.test/booking/SECRET" },
  });
  await flush(1000);

  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent)).not.toContain("SECRET");
  expect(sent[0]?.message).toBe("failed at /booking/[hidden]");
  expect(sent[0]?.request?.url).toBe("https://example.test/booking/[hidden]");
});
