import { flush, init } from "@sentry/tanstackstart-react";
import type { Log } from "@sentry/tanstackstart-react";
import { expect, test } from "vitest";
import {
  throttle,
  handleConvexLogStream,
  parseBatch,
  sentryLogSink,
  toSentryLog,
} from "./convex-log-stream.js";
import type {
  ConvexLogStreamOptions,
  ConvexLogStreamResult,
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

/** A minute after `CONSOLE_EVENT` was logged. */
const NOW = CONSOLE_EVENT.timestamp + 60_000;

function options(sink: SentryLogSink): ConvexLogStreamOptions {
  return { now: () => NOW, redact: redactEmails, secret: SECRET, sink };
}

/** What a batch of only forwarded lines is answered. */
function result(fields: Partial<ConvexLogStreamResult>): ConvexLogStreamResult {
  return { belowLevel: 0, forwarded: 0, ignored: 0, late: 0, repeats: 0, ...fields };
}

test("a signed batch goes to Sentry Logs, redacted, with where in Convex each line came from", async () => {
  const { sent, sink } = recordingSink();
  const body = JSON.stringify([CONSOLE_EVENT]);

  const response = await handleConvexLogStream(post(body, await sign(body)), options(sink));

  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual(result({ forwarded: 1 }));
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
    JSON.stringify({
      convex: CONVEX,
      message: "hello",
      timestamp: CONSOLE_EVENT.timestamp,
      topic: "verification",
    }),
    JSON.stringify({ execution_time_ms: 3, status: "success", topic: "function_execution" }),
    JSON.stringify({ audit_log_action: "push_config", topic: "audit_log" }),
    "",
  ].join("\n");

  const response = await handleConvexLogStream(post(body, await sign(body)), options(sink));

  expect(await response.json()).toEqual(result({ forwarded: 2, ignored: 2 }));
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

test("DEBUG lines are dropped unless asked for, and repeated lines in a batch go once with their count", async () => {
  const line = (
    fields: Partial<Extract<ConvexStreamEvent, { topic: "console" }>>,
  ): ConvexStreamEvent => ({
    ...CONSOLE_EVENT,
    ...fields,
  });
  const refused = "'email.webhook_refused' { problem: 'SIGNATURE_MISMATCH' }";
  const body = JSON.stringify([
    line({ log_level: "DEBUG", message: "'cache.miss' { key: 1 }" }),
    line({ message: refused }),
    line({ function: { ...CONSOLE_EVENT.function, request_id: "b" }, message: refused }),
    line({ message: refused }),
    // Another level or another function is another line.
    line({ log_level: "ERROR", message: refused }),
    line({ function: { ...CONSOLE_EVENT.function, path: "http:POST /x" }, message: refused }),
    // Two addresses that redact to the same text are one line.
    line({ message: "'mail.bounced' 'a@x.se'" }),
    line({ message: "'mail.bounced' 'b@x.se'" }),
  ]);

  const { sent, sink } = recordingSink();
  const response = await handleConvexLogStream(post(body, await sign(body)), options(sink));

  expect(await response.json()).toEqual(result({ belowLevel: 1, forwarded: 4, repeats: 3 }));
  expect(
    sent.map(({ attributes, level, message }) => [
      level,
      attributes["convex.function"],
      message,
      attributes["convex.repeats"],
      attributes["convex.request_ids"],
    ]),
  ).toEqual([
    [
      "warn",
      "bookings:start",
      "email.webhook_refused { problem: 'SIGNATURE_MISMATCH' }",
      3,
      // Each request once, in the order they came.
      "d064ef901f7ec0b7,b",
    ],
    [
      "error",
      "bookings:start",
      "email.webhook_refused { problem: 'SIGNATURE_MISMATCH' }",
      undefined,
      undefined,
    ],
    [
      "warn",
      "http:POST /x",
      "email.webhook_refused { problem: 'SIGNATURE_MISMATCH' }",
      undefined,
      undefined,
    ],
    ["warn", "bookings:start", "mail.bounced '[email]'", 2, "d064ef901f7ec0b7"],
  ]);

  const debug = recordingSink();
  const withDebug = await handleConvexLogStream(post(body, await sign(body)), {
    ...options(debug.sink),
    minLevel: "debug",
  });
  expect(await withDebug.json()).toEqual(result({ forwarded: 5, repeats: 3 }));
  expect(debug.sent[0]?.level).toBe("debug");

  const errorsOnly = recordingSink();
  await handleConvexLogStream(post(body, await sign(body)), {
    ...options(errorsOnly.sink),
    minLevel: "error",
  });
  expect(errorsOnly.sent.map(({ level }) => level)).toEqual(["error"]);
});

test("a line that arrives more than five minutes after it was logged is forwarded with its delay", async () => {
  const { sent, sink } = recordingSink();
  const late: ConvexStreamEvent = {
    ...CONSOLE_EVENT,
    message: "'held.back'",
    timestamp: CONSOLE_EVENT.timestamp - 5 * 60_000,
  };
  const body = JSON.stringify([late, CONSOLE_EVENT]);

  const response = await handleConvexLogStream(post(body, await sign(body)), {
    ...options(sink),
    now: () => CONSOLE_EVENT.timestamp + 1,
  });

  // Judged line by line, not by the batch's first event.
  expect(await response.json()).toEqual(result({ forwarded: 2, late: 1 }));
  expect(sent.map(({ attributes }) => attributes["convex.delay_ms"])).toEqual([
    5 * 60_000 + 1,
    undefined,
  ]);
});

test("a body over the limit answers 413 before its signature is checked, whatever content-length says", async () => {
  const { sent, sink } = recordingSink();
  const body = JSON.stringify([CONSOLE_EVENT]);
  const signature = await sign(body);
  // Every warning let through, to see each one.
  const limited: ConvexLogStreamOptions = {
    ...options(sink),
    maxBodyBytes: body.length - 1,
    throttle: () => 1,
  };

  const declared = await handleConvexLogStream(post(body, signature), limited);
  // A streamed body has no content-length; one that lies about it is read only up to the limit.
  const streamed = new Request("https://example.test/api/logs/convex", {
    body: new Blob([body]).stream(),
    duplex: "half",
    headers: { "content-length": "10", "x-webhook-signature": signature },
    method: "POST",
  });
  const undeclared = await handleConvexLogStream(streamed, limited);
  const atTheLimit = await handleConvexLogStream(post(body, signature), {
    ...limited,
    maxBodyBytes: body.length,
  });

  expect([declared.status, undeclared.status, atTheLimit.status]).toEqual([413, 413, 200]);
  // Each refusal says so in Sentry Logs, once; then the batch at the limit is forwarded.
  expect(sent.map(({ level, message }) => [level, message])).toEqual([
    ["warn", "convex.log_stream_batch_too_large"],
    ["warn", "convex.log_stream_batch_too_large"],
    [
      "warn",
      "booking.confirmation_undeliverable { reason: '[email] bounced', reference: 'SBS-1042' }",
    ],
  ]);
  // Not tagged as Convex's: nothing has shown the batch came from Convex.
  expect(sent[1]?.attributes).toEqual({
    "log_stream.max_body_bytes": body.length - 1,
    "log_stream.refusals": 1,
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

test("the size warning, which anyone can cause, is let through once a minute, with how many came", async () => {
  const { sent, sink } = recordingSink();
  let now = 0;
  const warnings = throttle({ intervalMs: 60_000, now: () => now });
  const tooLarge = () =>
    handleConvexLogStream(post("x".repeat(20), "sha256=00"), {
      ...options(sink),
      maxBodyBytes: 10,
      throttle: warnings,
    });

  for (let i = 0; i < 5; i++) {
    expect((await tooLarge()).status).toBe(413);
  }
  now += 60_000;
  await tooLarge();

  expect(sent.map(({ attributes }) => attributes["log_stream.refusals"])).toEqual([1, 5]);
});

test("a repeated line keeps the longest delay, and a dropped DEBUG line isn't counted late", async () => {
  const { sent, sink } = recordingSink();
  const at = (minutesAgo: number, level: "DEBUG" | "WARN"): ConvexStreamEvent => ({
    ...CONSOLE_EVENT,
    log_level: level,
    timestamp: NOW - minutesAgo * 60_000,
  });
  const body = JSON.stringify([at(0, "WARN"), at(9, "WARN"), at(7, "WARN"), at(20, "DEBUG")]);

  const response = await handleConvexLogStream(post(body, await sign(body)), options(sink));

  expect(await response.json()).toEqual(
    result({ belowLevel: 1, forwarded: 1, late: 2, repeats: 2 }),
  );
  expect(sent[0]?.attributes["convex.delay_ms"]).toBe(9 * 60_000);
  expect(sent[0]?.attributes["convex.repeats"]).toBe(3);
});
