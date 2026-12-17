import { logger } from "@sentry/tanstackstart-react";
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
 * and `verification` ({@link CONVEX_LOG_STREAM_TOPICS}); anything else
 * that arrives is counted and dropped.
 *
 * Event schema: https://docs.convex.dev/production/integrations/log-streams
 */

/** The topics the log stream subscribes to (`setupConvexLogStream` in `@workspace/convex-cli`). */
export const CONVEX_LOG_STREAM_TOPICS = ["console", "verification"] as const;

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
  /** Cuts secrets and personal data out of each forwarded line's text. */
  readonly redact: (text: string) => string;
  /** The stream's HMAC secret; `undefined` until it is set up, and every request is refused. */
  readonly secret: string | undefined;
  readonly sink: SentryLogSink;
};

/** What the endpoint answers a batch it took. */
export type ConvexLogStreamResult = { readonly forwarded: number; readonly ignored: number };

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
 * The endpoint a Convex webhook log stream posts to: `401` unless the
 * stream signed the body, `503` while no secret is set, `400` for a body
 * that isn't a batch of events; otherwise each log line goes to `sink`
 * and the answer counts what was forwarded and ignored.
 */
export async function handleConvexLogStream(request: Request, opts: ConvexLogStreamOptions) {
  if (request.method !== "POST") {
    return refuse(405, "Method Not Allowed");
  }
  if (opts.secret === undefined || opts.secret.length === 0) {
    return refuse(503, "Log stream not configured");
  }
  const body = new Uint8Array(await request.arrayBuffer());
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
  let forwarded = 0;
  for (const event of events) {
    if (event !== null) {
      const log = toSentryLog(event, opts.redact);
      opts.sink(log.level, { attributes: log.attributes, message: log.message });
      forwarded++;
    }
  }
  const result: ConvexLogStreamResult = { forwarded, ignored: events.length - forwarded };
  return Response.json(result, { headers: NO_STORE });
}
