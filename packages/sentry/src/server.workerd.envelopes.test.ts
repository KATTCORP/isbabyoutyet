import { captureException, logger, metrics, startSpan } from "@sentry/tanstackstart-react";
import { expect, test, vi } from "vitest";
import { initServerSentry, wrapFetchWithSentry } from "./server.workerd.js";
import { settleWaitUntil } from "./test/cloudflareWorkers.js";
import { readEnvelopes, recordEnvelopes, redactTestUrls } from "./test/sentEnvelopes.js";

/** The `baggage` of every request the app makes. */
const baggage: Array<string> = [];
// In place before the SDK starts, which wraps the `fetch` it finds.
vi.stubGlobal("fetch", async (_url: string, init: RequestInit | undefined) => {
  baggage.push(new Headers(init?.headers).get("baggage") ?? "");
  return new Response("{}");
});

initServerSentry({
  consoleLogs: true,
  dsn: "https://public@example.invalid/1",
  environment: "production",
  redact: redactTestUrls,
  release: "abc123",
});

/** Answers one request for `path` as a Worker does, and returns what it sent to Sentry. */
async function visit(path: string) {
  let sent: Array<string> = [];
  const app = wrapFetchWithSentry({
    fetch: async (request) => {
      // The client only exists inside a request.
      sent = recordEnvelopes();
      const { pathname } = new URL(request.url);
      await startSpan({ attributes: { attempt: 3 }, name: `load ${pathname}` }, async () => {
        captureException(new Error(`failed at ${pathname}`));
        console.warn(`failed at ${pathname}`, { page: pathname });
        logger.warn(`failed at ${pathname}`, { page: pathname });
        metrics.count("page.failed", 1, { attributes: { page: pathname } });
        await fetch(`https://api.test${pathname}?from=${pathname}`);
      });
      throw new Error(`crashed at ${request.url}`);
    },
  });
  const url = `https://app.test${path}?next=${path}`;
  await expect(app.fetch(new Request(url, { headers: { referer: url } }))).rejects.toThrow(
    "crashed at",
  );
  await settleWaitUntil();
  return sent;
}

test.each([
  ["/booking/SECRETTOKEN", "/booking/[hidden]"],
  ["/calendar/admin/SECRETTOKEN.ics", "/calendar/admin/[hidden].ics"],
  ["/baby/astrid-2027", "/baby/[hidden]"],
])(
  "a request for %s sends its spans, errors, logs and metric without the secret",
  async (path, redacted) => {
    vi.spyOn(console, "warn").mockReturnValue();
    using _restore: Disposable = { [Symbol.dispose]: () => vi.restoreAllMocks() };
    baggage.length = 0;

    const sent = await visit(path);

    expect(sent.join("\n")).not.toMatch(/SECRETTOKEN|astrid/);
    expect(baggage.join("\n")).not.toMatch(/SECRETTOKEN|astrid/);
    const { spans, types } = readEnvelopes(sent);
    expect([...types]).toEqual(expect.arrayContaining(["event", "log", "span", "trace_metric"]));
    const root = spans.find((span) => span.attributes["sentry.op"]?.value === "http.server");
    const child = spans.find((span) => span.name === `load ${redacted}`);
    const call = spans.find((span) => span.attributes["sentry.op"]?.value === "http.client");
    expect(root?.attributes["url.path"]).toEqual({ type: "string", value: redacted });
    expect(root?.attributes["url.full"]?.value).toContain(redacted);
    expect(JSON.stringify(call)).toContain(redacted);
    // The spans are whole: IDs and numbers are as the SDK made them.
    expect(root?.span_id).toMatch(/^[0-9a-f]{16}$/);
    expect(child?.parent_span_id).toBe(root?.span_id);
    expect(child?.attributes["attempt"]).toEqual({ type: "integer", value: 3 });
    // Both errors and both log lines arrived, redacted.
    const text = sent.join("\n");
    expect(text).toContain(`"value":"failed at ${redacted}"`);
    expect(text).toContain(`"value":"crashed at https://app.test${redacted}`);
    expect(text).toContain(`"body":"failed at ${redacted}"`);
  },
);
