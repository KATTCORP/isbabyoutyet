import { logger } from "@sentry/tanstackstart-react";
import { isNumber } from "@workspace/runtime/guards";
import { z } from "zod";

/**
 * Convex's log lines, forwarded to Sentry Logs.
 *
 * A Convex deployment's webhook log stream POSTs batches of events (a JSON
 * array, or JSON lines) to an endpoint of the web app, signed with the
 * stream's secret (HMAC-SHA256 of the body, hex, in `x-webhook-signature`
 * as `sha256=<hex>`). {@link handleConvexLogStream} checks the signature,
 * then sends each `console` event to Sentry Logs, run through the app's
 * `redact` first. Convex reports failing functions to Sentry itself
 * (its exception integration), so the stream only subscribes to `console`
 * (`LOG_STREAM_TOPICS` in `@workspace/convex-cli`); the `verification`
 * event Convex sends a new stream is logged too, and anything else that
 * arrives is counted and dropped.
 *
 * To keep Sentry Logs (and its bill) to what matters, `DEBUG` lines are
 * dropped (`minLevel`), and a line repeated within a batch is sent once
 * with its count. A body over `maxBodyBytes` is refused before its
 * signature is checked, and a line that arrives more than five minutes
 * after it was logged (a backlog, or a replay) carries its delay.
 *
 * Event schema: https://docs.convex.dev/production/integrations/log-streams
 */

/** A Sentry Logs severity. */
export type SentryLogLevel = "debug" | "error" | "info" | "warn";

/** What a log is sent with, besides its message. */
export type SentryLogAttributes = Record<string, boolean | number | string>;

/** Where forwarded lines go: Sentry Logs, or a fake in tests. */
export type SentryLogSink = (
  level: SentryLogLevel,
  log: { readonly attributes: SentryLogAttributes; readonly message: string },
) => void;

/** Sends a line to Sentry Logs through the SDK, which batches and flushes them. */
export const sentryLogSink: SentryLogSink = (level, log) => {
  logger[level](log.message, log.attributes);
};

export type ConvexLogStreamOptions = {
  /** The largest body read, in bytes (default {@link MAX_BODY_BYTES}); a larger one answers `413`. */
  readonly maxBodyBytes?: number;
  /**
   * The quietest level forwarded (default `info`): Convex's `DEBUG` lines
   * are dropped unless this is `debug`.
   */
  readonly minLevel?: SentryLogLevel;
  /** The clock a batch's age is measured by (default `Date.now`). */
  readonly now?: () => number;
  /** Cuts secrets and personal data out of each forwarded line's text. */
  readonly redact: (text: string) => string;
  /** The stream's HMAC secret; `undefined` until it is set up, and every request is refused. */
  readonly secret: string | undefined;
  readonly sink: SentryLogSink;
  /** Lets the endpoint's own warnings through (default: one a minute of each, see {@link throttle}). */
  readonly throttle?: (kind: string) => number | null;
};

/**
 * What the endpoint answers a batch it took: lines `forwarded`, events that
 * aren't log lines `ignored`, lines quieter than `minLevel` (`belowLevel`),
 * and lines that repeated one forwarded before them in the batch
 * (`repeats`), and how many were `late` (logged more than
 * {@link LATE_AFTER_MS} before they arrived).
 */
export type ConvexLogStreamResult = {
  readonly belowLevel: number;
  readonly forwarded: number;
  readonly ignored: number;
  readonly late: number;
  readonly repeats: number;
};

/**
 * The largest batch read. Convex cuts a long line short (`is_truncated`), so
 * a genuine batch stays well below it; Vercel refuses bodies over 4.5 MB
 * anyway.
 */
export const MAX_BODY_BYTES = 1024 * 1024;

/**
 * A line logged longer ago than this is late: Convex held it back (its
 * retries after an outage), or the signed batch was captured and sent
 * again. It is forwarded all the same, with `convex.delay_ms`, so a
 * backlog isn't lost and a replay shows for what it is.
 */
export const LATE_AFTER_MS = 5 * 60 * 1000;

/** At most this many request ids are listed on a line that repeated (`convex.request_ids`). */
const MAX_LISTED_REQUESTS = 10;

const LEVEL_ORDER = {
  debug: 0,
  error: 3,
  info: 1,
  warn: 2,
} as const satisfies Record<SentryLogLevel, number>;

const CONSOLE_LEVELS = {
  DEBUG: "debug",
  ERROR: "error",
  INFO: "info",
  LOG: "info",
  WARN: "warn",
} as const satisfies Record<string, SentryLogLevel>;

/** The deployment an event came from. */
const deploymentFields = z.object({
  deployment_name: z.string().optional(),
  deployment_type: z.string().optional(),
});

/** Which function logged the line (`null` runtime: an action that failed before it started). */
const functionFields = z.object({
  path: z.string().optional(),
  request_id: z.string().optional(),
  runtime: z.string().nullish(),
  type: z.string().optional(),
});

/** A `console.*` line from a Convex function. */
const consoleEvent = z.object({
  convex: deploymentFields.optional(),
  function: functionFields.optional(),
  is_truncated: z.boolean().optional(),
  log_level: z.enum(["DEBUG", "ERROR", "INFO", "LOG", "WARN"]),
  message: z.string(),
  system_code: z.string().nullish(),
  timestamp: z.number().optional(),
  topic: z.literal("console"),
});

/** Sent once when the stream is set up, to check it works. */
const verificationEvent = z.object({
  convex: deploymentFields.optional(),
  message: z.string().optional(),
  timestamp: z.number().optional(),
  topic: z.literal("verification"),
});

const streamEvent = z.discriminatedUnion("topic", [consoleEvent, verificationEvent]);

/** A stream event this endpoint forwards. */
export type ConvexStreamEvent = z.infer<typeof streamEvent>;

const batchItems = z.array(z.json());

const NO_STORE = { "Cache-Control": "no-store" } as const satisfies Record<string, string>;

function refuse(status: number, reason: string) {
  return new Response(reason, { headers: NO_STORE, status });
}

const SIGNATURE = /^sha256=((?:[0-9a-f]{2})+)$/i;

/** Whether `signature` (`sha256=<hex>`) is the HMAC-SHA256 of `body` under `secret`. */
export async function isSignedBy(opts: {
  body: Uint8Array<ArrayBuffer>;
  secret: string;
  signature: string | null;
}) {
  const hex = SIGNATURE.exec(opts.signature ?? "")?.[1];
  if (hex === undefined) {
    return false;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(opts.secret),
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["verify"],
  );
  const signature = new Uint8Array(hex.length / 2);
  for (let i = 0; i < signature.length; i++) {
    signature[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  // `verify` compares in constant time.
  return await crypto.subtle.verify("HMAC", key, signature, opts.body);
}

/**
 * The events of a batch (a JSON array, or one JSON value per line), each
 * one this endpoint forwards, or `null` for any other (a `function_execution`
 * or `audit_log` event, say). `null` for a body that is neither.
 */
export function parseBatch(text: string): Array<ConvexStreamEvent | null> | null {
  const trimmed = text.trim();
  let items: z.infer<typeof batchItems>;
  try {
    items = batchItems.parse(
      trimmed.startsWith("[")
        ? JSON.parse(trimmed)
        : trimmed
            .split("\n")
            .filter((line) => line.trim().length > 0)
            .map((line) => JSON.parse(line)),
    );
  } catch {
    return null;
  }
  return items.map((item) => streamEvent.safeParse(item).data ?? null);
}

/**
 * Convex sends a `console.log`'s arguments as `object-inspect` text: a
 * string argument comes quoted (`'booking.confirmation_failed' { … }`).
 * The first one's quotes are dropped, and when it is an event name
 * (`booking.confirmation_failed`, `email.webhook_event`) it becomes the
 * `convex.event` attribute, to search and group by.
 */
type ReadMessage = { readonly event: string | undefined; readonly text: string };

function readMessage(message: string): ReadMessage {
  const quoted = /^'((?:[^'\\]|\\.)*)'(?=\s|$)/.exec(message);
  const first = quoted?.[1];
  if (quoted === null || first === undefined) {
    return { event: undefined, text: message };
  }
  return {
    event: /^[a-z][\w-]*(?:\.[\w-]+)+$/.test(first) ? first : undefined,
    text: `${first}${message.slice(quoted[0].length)}`,
  };
}

/** Each attribute set only when it has a value. */
function definedAttributes(
  attributes: Record<string, boolean | number | string | null | undefined>,
) {
  return Object.fromEntries(
    Object.entries(attributes).filter(
      (entry): entry is [string, boolean | number | string] =>
        entry[1] !== null && entry[1] !== undefined,
    ),
  );
}

/** The attributes every forwarded event carries: where in Convex it came from. */
function sourceAttributes(event: ConvexStreamEvent) {
  const fn = event.topic === "console" ? event.function : undefined;
  return definedAttributes({
    "convex.deployment": event.convex?.deployment_name,
    "convex.deployment_type": event.convex?.deployment_type,
    "convex.function": fn?.path,
    "convex.function_runtime": fn?.runtime,
    "convex.function_type": fn?.type,
    "convex.request_id": fn?.request_id,
    "convex.timestamp":
      event.timestamp === undefined ? undefined : new Date(event.timestamp).toISOString(),
    runtime: "convex",
  });
}

/** One forwarded line. */
export type ForwardedLog = {
  readonly attributes: SentryLogAttributes;
  readonly level: SentryLogLevel;
  readonly message: string;
};

/** The Sentry log for one stream event, its text run through `redact`. */
export function toSentryLog(
  event: ConvexStreamEvent,
  redact: (text: string) => string,
): ForwardedLog {
  if (event.topic === "verification") {
    return {
      attributes: sourceAttributes(event),
      level: "info",
      message: `convex.log_stream_verified: ${redact(event.message ?? "")}`,
    };
  }
  const read = readMessage(redact(event.message));
  return {
    attributes: {
      ...sourceAttributes(event),
      ...definedAttributes({
        "convex.event": read.event,
        "convex.is_truncated": event.is_truncated === true ? true : undefined,
        "convex.log_level": event.log_level,
        "convex.system_code": event.system_code,
      }),
    },
    level: CONSOLE_LEVELS[event.log_level],
    message: read.text,
  };
}

/**
 * The body, read no further than `maxBytes`: `null` when it is longer
 * (whatever its `content-length` said).
 */
async function readCapped(request: Request, maxBytes: number) {
  const chunks: Array<Uint8Array> = [];
  let length = 0;
  const reader = request.body?.getReader();
  if (reader === undefined) {
    return new Uint8Array(0);
  }
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) {
      break;
    }
    length += chunk.value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(chunk.value);
  }
  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

/** A forwarded line, the request ids of every time it came in the batch, and the longest delay. */
type Collapsed = { delay: number; readonly log: ForwardedLog; readonly requests: Array<string> };

/** A line's `convex.delay_ms`, `0` when it wasn't late. */
function delayOf(log: ForwardedLog) {
  const delay = log.attributes["convex.delay_ms"];
  return isNumber(delay) ? delay : 0;
}

/**
 * The batch's log lines, each distinct one once: a line that repeats an
 * earlier one (same level, function and redacted text) only adds to its
 * count, sent as `convex.repeats`, with the first
 * {@link MAX_LISTED_REQUESTS} request ids as `convex.request_ids`.
 */
function collapse(logs: ReadonlyArray<ForwardedLog>) {
  const distinct = new Map<string, Collapsed>();
  for (const log of logs) {
    const key = JSON.stringify([log.level, log.attributes["convex.function"], log.message]);
    const requestId = String(log.attributes["convex.request_id"] ?? "");
    const seen = distinct.get(key);
    if (seen === undefined) {
      distinct.set(key, { delay: delayOf(log), log, requests: [requestId] });
    } else {
      seen.requests.push(requestId);
      seen.delay = Math.max(seen.delay, delayOf(log));
    }
  }
  return [...distinct.values()].map(({ delay, log, requests }): ForwardedLog => {
    if (requests.length === 1) {
      return log;
    }
    const listed = [...new Set(requests.filter((id) => id.length > 0))].slice(
      0,
      MAX_LISTED_REQUESTS,
    );
    return {
      ...log,
      attributes: {
        ...log.attributes,
        ...definedAttributes({
          // The latest of them, should any have been late.
          "convex.delay_ms": delay > 0 ? delay : undefined,
          "convex.repeats": requests.length,
          "convex.request_ids": listed.length > 0 ? listed.join(",") : undefined,
        }),
      },
    };
  });
}

/** What {@link throttle} is made with. */
type ThrottleOptions = { readonly intervalMs: number; readonly now: () => number };

/**
 * Lets one of each kind through per `intervalMs`: answers, for a kind, how
 * many came since the last one let through (this one included), or `null`
 * to stay quiet. A refusal that anyone can cause (one before the signature
 * is checked) can't flood the logs that way.
 */
export function throttle(opts: ThrottleOptions) {
  const passed = new Map<string, { at: number; since: number }>();
  return (kind: string) => {
    const now = opts.now();
    const last = passed.get(kind);
    if (last !== undefined && now >= last.at && now - last.at < opts.intervalMs) {
      last.since++;
      return null;
    }
    passed.set(kind, { at: now, since: 0 });
    return (last?.since ?? 0) + 1;
  };
}

/** The endpoint's own warnings, at most one a minute each (this instance's memory). */
const endpointWarnings = throttle({ intervalMs: 60_000, now: () => Date.now() });

/**
 * Says (to Sentry Logs, at most once a minute with the count, see
 * {@link throttle}) that a batch was refused for its size, then refuses it.
 * The line isn't tagged `runtime: convex`: it is the endpoint's, and
 * nothing has shown that the batch came from Convex.
 */
function refuseTooLarge(opts: ConvexLogStreamOptions, size: number | null) {
  const refusals = (opts.throttle ?? endpointWarnings)("batch_too_large");
  if (refusals !== null) {
    opts.sink("warn", {
      attributes: definedAttributes({
        "log_stream.body_bytes": size,
        "log_stream.max_body_bytes": opts.maxBodyBytes ?? MAX_BODY_BYTES,
        "log_stream.refusals": refusals,
      }),
      message: "convex.log_stream_batch_too_large",
    });
  }
  return refuse(413, "Batch too large");
}

/**
 * The endpoint a Convex webhook log stream posts to: `413` for a body over
 * `maxBodyBytes` (and a warning in Sentry Logs), `401` unless the stream
 * signed the body, `503` while no secret is set, `400` for a body that
 * isn't a batch of events. Otherwise each log line at `minLevel` or louder
 * goes to `sink` (repeats in the batch once, with their count; a line
 * logged more than {@link LATE_AFTER_MS} ago with `convex.delay_ms`), and
 * the answer counts what happened to the rest.
 */
export async function handleConvexLogStream(request: Request, opts: ConvexLogStreamOptions) {
  if (request.method !== "POST") {
    return refuse(405, "Method Not Allowed");
  }
  if (opts.secret === undefined || opts.secret.length === 0) {
    return refuse(503, "Log stream not configured");
  }
  const maxBodyBytes = opts.maxBodyBytes ?? MAX_BODY_BYTES;
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBodyBytes) {
    return refuseTooLarge(opts, declared);
  }
  const body = await readCapped(request, maxBodyBytes);
  if (body === null) {
    return refuseTooLarge(opts, null);
  }
  const signed = await isSignedBy({
    body,
    secret: opts.secret,
    signature: request.headers.get("x-webhook-signature"),
  });
  if (!signed) {
    return refuse(401, "Unauthorized");
  }
  const events = parseBatch(new TextDecoder().decode(body));
  if (events === null) {
    return refuse(400, "Not a batch of log events");
  }
  const now = (opts.now ?? Date.now)();
  const logs = events.flatMap((event) => {
    if (event === null) {
      return [];
    }
    const log = toSentryLog(event, opts.redact);
    const delay = event.timestamp === undefined ? 0 : now - event.timestamp;
    if (delay <= LATE_AFTER_MS) {
      return [log];
    }
    return [{ ...log, attributes: { ...log.attributes, "convex.delay_ms": delay } }];
  });
  const minLevel = LEVEL_ORDER[opts.minLevel ?? "info"];
  const loud = logs.filter((log) => LEVEL_ORDER[log.level] >= minLevel);
  // Only lines that were forwarded count as late; a dropped DEBUG line doesn't.
  const late = loud.filter((log) => delayOf(log) > 0).length;
  const distinct = collapse(loud);
  for (const log of distinct) {
    opts.sink(log.level, { attributes: log.attributes, message: log.message });
  }
  const result: ConvexLogStreamResult = {
    belowLevel: logs.length - loud.length,
    forwarded: distinct.length,
    ignored: events.length - logs.length,
    late,
    repeats: loud.length - distinct.length,
  };
  return Response.json(result, { headers: NO_STORE });
}
