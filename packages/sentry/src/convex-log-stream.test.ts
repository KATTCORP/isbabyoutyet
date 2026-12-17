import { flush, init } from "@sentry/tanstackstart-react";
import type { Log } from "@sentry/tanstackstart-react";
import { expect, test } from "vitest";
import {
  handleConvexLogStream,
  parseBatch,
  sentryLogSink,
  toSentryLog,
} from "./convex-log-stream.js";
import type {
  ConvexLogStreamOptions,
  ConvexStreamEvent,
  ForwardedLog,
  SentryLogSink,
} from "./convex-log-stream.js";

const SECRET = "whsec-test-secret";

/** Every event's `convex` field (the project fields are not forwarded). */
const CONVEX = {
  deployment_name: "flexible-vole-311",
  deployment_type: "prod",
  project_name: "strongbysofie",
  project_slug: "strongbysofie",
} as const satisfies Record<string, string>;

/** What `console.warn("booking.confirmation_undeliverable", { … })` streams as. */
const CONSOLE_EVENT = {
  convex: CONVEX,
  function: {
    path: "bookings:start",
    request_id: "d064ef901f7ec0b7",
    runtime: "convex",
    type: "action",
  },
  is_truncated: false,
  log_level: "WARN",
  message:
    "'booking.confirmation_undeliverable' { reason: 'anna@example.se bounced', reference: 'SBS-1042' }",
  timestamp: 1_765_958_400_000,
  topic: "console",
} as const satisfies ConvexStreamEvent;

async function sign(body: string, secret = SECRET) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return `sha256=${Array.from(mac, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

type RecordingSink = { readonly sent: Array<ForwardedLog>; readonly sink: SentryLogSink };

function recordingSink(): RecordingSink {
  const sent: Array<ForwardedLog> = [];
  return {
    sent,
    sink: (level, log) => {
      sent.push({ attributes: log.attributes, level, message: log.message });
    },
  };
}

function post(body: string, signature: string | null) {
  const request = new Request("https://example.test/api/logs/convex", { body, method: "POST" });
  if (signature !== null) {
    request.headers.set("x-webhook-signature", signature);
  }
  return request;
}

const redactEmails = (text: string) => text.replaceAll(/[\w.]+@[\w.]+\.se/g, "[email]");

function options(sink: SentryLogSink): ConvexLogStreamOptions {
  return { redact: redactEmails, secret: SECRET, sink };
}

test("a signed batch goes to Sentry Logs, redacted, with where in Convex each line came from", async () => {
  const { sent, sink } = recordingSink();
  const body = JSON.stringify([CONSOLE_EVENT]);

  const response = await handleConvexLogStream(post(body, await sign(body)), options(sink));

  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ forwarded: 1, ignored: 0 });
  expect(sent).toEqual([
    {
      attributes: {
        "convex.deployment": "flexible-vole-311",
        "convex.deployment_type": "prod",
        "convex.event": "booking.confirmation_undeliverable",
        "convex.function": "bookings:start",
        "convex.function_runtime": "convex",
        "convex.function_type": "action",
        "convex.log_level": "WARN",
        "convex.request_id": "d064ef901f7ec0b7",
        "convex.timestamp": "2025-12-17T08:00:00.000Z",
        runtime: "convex",
      },
      level: "warn",
      message:
        "booking.confirmation_undeliverable { reason: '[email] bounced', reference: 'SBS-1042' }",
    },
  ] satisfies Array<ForwardedLog>);
});

test("unsigned, wrongly signed or tampered batches are refused and nothing is forwarded", async () => {
  const { sent, sink } = recordingSink();
  const body = JSON.stringify([CONSOLE_EVENT]);
  const signature = await sign(body);

  for (const request of [
    post(body, null),
    post(body, await sign(body, "another-secret")),
    post(body, signature.replace("sha256=", "")),
    post(body, "sha256=not-hex"),
    post(body.replace("SBS-1042", "SBS-1043"), signature),
  ]) {
    const response = await handleConvexLogStream(request, options(sink));
    expect(response.status).toBe(401);
  }
  expect(sent).toEqual([]);
});

test("without a secret every request is refused; only POST is answered", async () => {
  const { sent, sink } = recordingSink();
  const body = JSON.stringify([CONSOLE_EVENT]);

  const unconfigured = await handleConvexLogStream(post(body, await sign(body)), {
    ...options(sink),
    secret: undefined,
  });
  const get = await handleConvexLogStream(
    new Request("https://example.test/api/logs/convex"),
    options(sink),
  );

  expect(unconfigured.status).toBe(503);
  expect(get.status).toBe(405);
  expect(sent).toEqual([]);
});

test("JSON lines work too, and events that aren't log lines are counted, not forwarded", async () => {
  const { sent, sink } = recordingSink();
  const body = [
    JSON.stringify({ ...CONSOLE_EVENT, log_level: "LOG", message: "'plain text'" }),
    JSON.stringify({ convex: CONVEX, message: "hello", timestamp: 1, topic: "verification" }),
    JSON.stringify({ execution_time_ms: 3, status: "success", topic: "function_execution" }),
    JSON.stringify({ audit_log_action: "push_config", topic: "audit_log" }),
    "",
  ].join("\n");

  const response = await handleConvexLogStream(post(body, await sign(body)), options(sink));

  expect(await response.json()).toEqual({ forwarded: 2, ignored: 2 });
  expect(sent.map(({ level, message }) => ({ level, message }))).toEqual([
    { level: "info", message: "plain text" },
    { level: "info", message: "convex.log_stream_verified: hello" },
  ]);
});

test("a signed body that isn't a batch of events answers 400", async () => {
  const { sink } = recordingSink();
  for (const body of ["{not json", '{"topic":"console"}\n[']) {
    const response = await handleConvexLogStream(post(body, await sign(body)), options(sink));
    expect(response.status).toBe(400);
  }
});

test("parseBatch reads an array or JSON lines, and keeps only the events it forwards", () => {
  const verification = {
    message: "hi",
    topic: "verification",
  } as const satisfies ConvexStreamEvent;

  expect(parseBatch(JSON.stringify([1, verification, { topic: "console" }]))).toEqual([
    null,
    verification,
    // A console event without its level and message isn't one.
    null,
  ]);
  expect(parseBatch(`${JSON.stringify(verification)}\n"x"\n`)).toEqual([verification, null]);
  expect(parseBatch("[")).toBeNull();
  expect(parseBatch('{"a":1}')).toEqual([null]);
});

test("Convex's levels map onto Sentry's, and odd lines keep what they have", () => {
  const levels = ["DEBUG", "INFO", "LOG", "WARN", "ERROR"] as const;
  const level = (logLevel: (typeof levels)[number]) =>
    toSentryLog({ ...CONSOLE_EVENT, log_level: logLevel }, (text) => text).level;

  expect(levels.map(level)).toEqual(["debug", "info", "info", "warn", "error"]);
  expect(parseBatch(JSON.stringify([{ ...CONSOLE_EVENT, log_level: "TRACE" }]))).toEqual([null]);

  const bare = toSentryLog(
    {
      is_truncated: true,
      log_level: "WARN",
      message: "'Not an event name' 42",
      system_code: "TooManyReads",
      topic: "console",
    },
    (text) => text,
  );
  expect(bare).toEqual({
    attributes: {
      "convex.is_truncated": true,
      "convex.log_level": "WARN",
      "convex.system_code": "TooManyReads",
      runtime: "convex",
    },
    level: "warn",
    message: "Not an event name 42",
  });
});

test("sentryLogSink sends through the SDK, where beforeSendLog sees it", async () => {
  const seen: Array<Log> = [];
  init({
    beforeSendLog: (log) => {
      seen.push(log);
      return null;
    },
    dsn: "https://public@example.invalid/1",
  });

  sentryLogSink("warn", { attributes: { runtime: "convex" }, message: "hello" });
  await flush(1000);

  expect(seen).toHaveLength(1);
  expect(seen[0]?.level).toBe("warn");
  expect(seen[0]?.message).toBe("hello");
  expect(seen[0]?.attributes?.runtime).toBe("convex");
});
