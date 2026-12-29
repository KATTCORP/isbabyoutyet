import { createServer } from "node:http";
import {
  captureException,
  continueTrace,
  flush,
  getTraceData,
  logger,
  metrics,
  startInactiveSpan,
  startSpan,
  updateSpanName,
  withActiveSpan,
} from "@sentry/tanstackstart-react";
import { expect, test, vi } from "vitest";
import { initServerSentry, wrapFetchWithSentry } from "./server.js";
import { readEnvelopes, recordEnvelopes, redactTestUrls } from "./test/sentEnvelopes.js";

const redact = vi.fn(redactTestUrls);

// One SDK per test file: a second `init` is skipped.
initServerSentry({
  consoleLogs: false,
  dsn: "https://public@example.invalid/1",
  environment: "production",
  redact,
  release: "abc123",
});
const sent = recordEnvelopes();

/** Answers one request for `path` the way a Node host does, with the app's server entry behind it. */
async function visit(path: string) {
  const app = wrapFetchWithSentry({
    fetch: async (request) => {
      const { pathname } = new URL(request.url);
      startSpan({ attributes: { attempt: 3 }, name: `load ${pathname}` }, () => {
        captureException(new Error(`failed at ${pathname}`));
        logger.warn(`failed at ${pathname}`, { page: pathname });
        metrics.count("page.failed", 1, { attributes: { page: pathname } });
      });
      return new Response("page");
    },
  });
  const server = createServer((request, response) => {
    void Promise.resolve(app.fetch(new Request(new URL(request.url ?? "/", "http://app.test"))))
      .then(async (answer) => await answer.text())
      .then((body) => response.end(body));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  await using _close: AsyncDisposable = {
    [Symbol.asyncDispose]: async () => {
      await new Promise((resolve) => server.close(resolve));
    },
  };
  const address = server.address();
  const port = address !== null && Object(address) === address ? Object(address).port : 0;
  await fetch(`http://127.0.0.1:${port}${path}`, {
    headers: { connection: "close", referer: `https://app.test${path}` },
  });
}

test.each([
  ["/booking/SECRETTOKEN", "/booking/[hidden]"],
  ["/calendar/admin/SECRETTOKEN.ics", "/calendar/admin/[hidden].ics"],
  ["/baby/astrid-2027", "/baby/[hidden]"],
])(
  "a request for %s sends its spans, error, log and metric without the secret",
  async (path, redacted) => {
    sent.length = 0;

    await visit(path);
    await flush(1000);

    expect(sent.join("\n")).not.toMatch(/SECRETTOKEN|astrid/);
    const { spans, types } = readEnvelopes(sent);
    expect([...types]).toEqual(expect.arrayContaining(["event", "log", "span", "trace_metric"]));
    const root = spans.find((span) => span.attributes["sentry.op"]?.value === "http.server");
    const child = spans.find((span) => span.name === `load ${redacted}`);
    expect(root?.attributes["url.path"]).toEqual({ type: "string", value: redacted });
    expect(root?.attributes["url.full"]?.value).toContain(redacted);
    expect(root?.attributes["http.response.status_code"]).toEqual({ type: "integer", value: 200 });
    // The span is whole: IDs, times and numbers are as the SDK made them.
    expect(root?.is_segment).toBe(true);
    expect(root?.span_id).toMatch(/^[0-9a-f]{16}$/);
    expect(child?.parent_span_id).toBe(root?.span_id);
    expect(child?.trace_id).toBe(root?.trace_id);
    expect(child?.attributes["attempt"]).toEqual({ type: "integer", value: 3 });
    expect(child?.end_timestamp).toBeGreaterThanOrEqual(child?.start_timestamp ?? Infinity);
  },
);

test("a segment renamed after its child was captured, its trace header and its links lose the secret", async () => {
  sent.length = 0;
  const segment = startInactiveSpan({ name: "starting" });
  withActiveSpan(segment, () => {
    startSpan({ name: "child" }, () => {});
    updateSpanName(segment, "open /booking/SECRETTOKEN");
    expect(getTraceData().baggage).toContain("sentry-transaction");
    expect(getTraceData().baggage).not.toContain("SECRETTOKEN");
  });
  segment.addLink({
    attributes: { from: "/booking/SECRETTOKEN" },
    context: segment.spanContext(),
  });
  segment.end();
  await flush(1000);

  expect(sent.join("\n")).not.toContain("SECRETTOKEN");
  const { spans } = readEnvelopes(sent);
  expect(spans.map((span) => span.name).toSorted()).toEqual(["child", "open /booking/[hidden]"]);
});

test("a trace continued from another service's `baggage` loses the secret in its name", async () => {
  sent.length = 0;
  continueTrace(
    {
      baggage:
        "sentry-trace_id=0123456789abcdef0123456789abcdef,sentry-public_key=public,sentry-transaction=%2Fbooking%2FSECRETTOKEN",
      sentryTrace: "0123456789abcdef0123456789abcdef-0123456789abcdef-1",
    },
    () => {
      startSpan({ name: "continued" }, () => {});
    },
  );
  await flush(1000);

  expect(sent.join("\n")).not.toContain("SECRETTOKEN");
  expect(sent.join("\n")).toContain('"transaction":"/booking/[hidden]"');
  expect(readEnvelopes(sent).spans.map((span) => span.name)).toEqual(["continued"]);
});

test("a text that repeats in an envelope is redacted once, and again in the next", async () => {
  redact.mockClear();
  for (let envelope = 1; envelope <= 2; envelope++) {
    startSpan({ name: "page" }, () => {
      for (let index = 0; index < 20; index++) {
        startSpan({ attributes: { page: "/baby/astrid-2027" }, name: "part" }, () => {});
      }
    });
    await flush(1000);
    expect(redact.mock.calls.filter(([text]) => text === "/baby/astrid-2027")).toHaveLength(
      envelope,
    );
  }
});

test("when `redact` throws the span is still sent, without the text", async () => {
  sent.length = 0;
  startSpan({ attributes: { count: 2, url: "/x/BROKEN" }, name: "BROKEN" }, () => {});
  await flush(1000);

  expect(sent.join("\n")).not.toContain("BROKEN");
  const [span] = readEnvelopes(sent).spans;
  expect(span?.name).toBe("[redaction failed]");
  expect(span?.attributes["url"]?.value).toBe("[redaction failed]");
  expect(span?.attributes["count"]?.value).toBe(2);
});

test("a large batch of spans is sent whole", async () => {
  sent.length = 0;
  startSpan({ name: "batch" }, () => {
    for (let index = 0; index < 900; index++) {
      startSpan({ name: `load /baby/astrid-${index}` }, () => {});
    }
  });
  await flush(1000);

  expect(sent.join("\n")).not.toMatch(/astrid|truncated/);
  expect(readEnvelopes(sent).spans).toHaveLength(901);
});
