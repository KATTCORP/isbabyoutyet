import type { addIntegration } from "@sentry/tanstackstart-react";
import { isFunction, isPlainObject, isString } from "@workspace/runtime/guards";
import type { JsonValue } from "@workspace/runtime/json";

/** Cuts secrets and personal data out of one string. */
export type Redact = (text: string) => string;

type Integration = Parameters<typeof addIntegration>[0];

type SentryClient = Parameters<NonNullable<Integration["setup"]>>[0];

/** What stands in for a string that `redact` threw on: the string itself is never sent. */
const REDACTION_FAILED = "[redaction failed]";

/** What stands in for a route parameter (see {@link ROUTE_PARAMETER}). */
const PARAMETER = "[parameter]";

/**
 * The attributes the router tracing fills with a route's parameters
 * (`url.path.parameter.token`, `params.token`). Their value is the bare
 * parameter, with nothing around it that tells a `redact` it is a secret, so
 * it is always cut out. The path, redacted, is in `url.path`.
 */
const ROUTE_PARAMETER = /^(?:url\.path\.parameter|params)\./;

/**
 * The text a visitor reads or hears, which the browser SDK puts in the
 * selector of a clicked, largest or shifted element
 * (`img.cover[alt="Photo of …"]`): it can hold anyone's name. It may
 * hold a `]`, so it ends at `"]`, or with the whole selector.
 */
const ELEMENT_TEXT = /\[(alt|aria-label|title)="[\s\S]*?(?:"\]|$)/g;

/** The fields that hold a Sentry ID, which ties spans, errors and logs together. */
const ID_FIELD = /^(?:event_id|parent_span_id|sid|span_id|trace_id)$/;

const SENTRY_ID = /^(?:[0-9a-f]{16}|[0-9a-f]{32})$/;

/** What stands in for a value that can't be copied (a getter that throws, say). */
const UNSERIALIZABLE = "[unserializable]";

/** What stands in for everything past {@link MAX_NODES} or {@link MAX_TEXT}. */
const TRUNCATED = "[truncated]";

/** The most objects, arrays and values copied from one value: Sentry caps an event far below. */
const MAX_NODES = 20_000;

/** The most characters of text copied from one value (Sentry refuses events over 1 MB). */
const MAX_TEXT = 2_000_000;

/** Copying ran past {@link MAX_NODES} or {@link MAX_TEXT}. */
class CopyTooLargeError extends Error {
  override readonly name = "CopyTooLargeError";
}

/** How much a copy has taken so far. */
type Budget = { nodes: number; text: number };

/** Counts one more value of `text` characters, or throws past the budget. */
function spend(budget: Budget, text: number) {
  budget.nodes++;
  budget.text += text;
  if (budget.nodes > MAX_NODES || budget.text > MAX_TEXT) {
    throw new CopyTooLargeError("Too large to copy");
  }
}

/** An object being copied, and what was put in its place (the holder of its fields). */
type Ancestor = { readonly copy: object; readonly original: object };

/**
 * `value` as JSON, with what JSON can't carry made plain: an `Error` as its
 * name, message, stack, cause and own fields, a `Map` as its entries, a `Set` as
 * its values, a `BigInt` as `"12n"`, and a cycle as `"[Circular]"` (one
 * object in two places is copied twice). Throws what `JSON.stringify` throws
 * (a getter that throws, a `toJSON` that never ends), and past the budget.
 */
function serialize<V>(value: V) {
  const ancestors: Array<Ancestor> = [];
  const budget: Budget = { nodes: 0, text: 0 };
  return JSON.stringify(value, function replace(_key, item) {
    const tag = Object.prototype.toString.call(item);
    spend(budget, tag === "[object String]" ? String(item).length : 0);
    if (tag === "[object BigInt]") {
      return `${String(item)}n`;
    }
    let copy = item;
    if (tag === "[object Error]") {
      copy = {
        cause: item.cause,
        message: item.message,
        name: item.name,
        stack: item.stack,
        ...item,
      };
    } else if (tag === "[object Map]") {
      copy = [...item.entries()];
    } else if (tag === "[object Set]") {
      copy = [...item.values()];
    }
    if (!isPlainObject(copy) && !Array.isArray(copy)) {
      return copy;
    }
    // `this` holds `item`: the ancestors below it are done.
    while (ancestors.length > 0 && ancestors.at(-1)?.copy !== this) {
      ancestors.pop();
    }
    if (ancestors.some((ancestor) => ancestor.original === item)) {
      return "[Circular]";
    }
    ancestors.push({ copy, original: item });
    return copy;
  });
}

/** One pass of {@link jsonSafe}: the objects above the value being copied, and the budget. */
type SafeCopy = { readonly ancestors: Array<object>; readonly budget: Budget };

/** `value`'s fields, `[]` when even listing them throws (a revoked proxy). */
function ownKeys<V extends object>(value: V) {
  try {
    return Object.keys(value);
  } catch {
    return [];
  }
}

/**
 * A JSON copy of `value` made field by field, for when {@link serialize}
 * threw: a part that can't be read becomes `"[unserializable]"`, a cycle
 * `"[Circular]"`, and all past the budget `"[truncated]"`. One pass, so it
 * takes time linear in what it copies.
 */
function jsonSafe<V>(value: V, copy: SafeCopy): JsonValue {
  const tag = Object.prototype.toString.call(value);
  if (copy.budget.nodes >= MAX_NODES || copy.budget.text >= MAX_TEXT) {
    return TRUNCATED;
  }
  copy.budget.nodes++;
  if (isString(value)) {
    copy.budget.text += value.length;
    return value;
  }
  if (tag === "[object Number]" || tag === "[object Boolean]" || value === null) {
    return JSON.parse(JSON.stringify(value) ?? "null");
  }
  if (tag === "[object BigInt]") {
    return `${String(value)}n`;
  }
  if (!isPlainObject(value) && !Array.isArray(value)) {
    // `undefined`, a function, a symbol.
    return null;
  }
  if (copy.ancestors.includes(value)) {
    return "[Circular]";
  }
  copy.ancestors.push(value);
  try {
    return copyObject(value, copy);
  } catch {
    return UNSERIALIZABLE;
  } finally {
    copy.ancestors.pop();
  }
}

/** The JSON copy of an object or array that isn't a cycle (see {@link jsonSafe}). */
function copyObject<V extends object>(value: V, copy: SafeCopy): JsonValue {
  if (Array.isArray(value)) {
    return value.map((item) => jsonSafe(item, copy));
  }
  if (!isPlainObject(value)) {
    return UNSERIALIZABLE;
  }
  const tag = Object.prototype.toString.call(value);
  if (tag === "[object Map]" || tag === "[object Set]") {
    // Its entries as `serialize` copies them, or nothing: never retried below.
    const json = serialize(value);
    copy.budget.text += json?.length ?? 0;
    return json === undefined ? null : JSON.parse(json);
  }
  const toJson = value.toJSON;
  if (isFunction(toJson)) {
    return jsonSafe(toJson.call(value), copy);
  }
  const fields = new Map<string, JsonValue>();
  if (tag === "[object Error]") {
    fields.set("name", jsonSafe(value.name, copy));
    fields.set("message", jsonSafe(value.message, copy));
    fields.set("stack", jsonSafe(value.stack, copy));
    if (value.cause !== undefined) {
      fields.set("cause", jsonSafe(value.cause, copy));
    }
  }
  for (const key of ownKeys(value)) {
    let field: JsonValue = UNSERIALIZABLE;
    try {
      const item = value[key];
      // What JSON leaves out of an object (`undefined`, a function) stays out.
      if (item === undefined || isFunction(item)) {
        continue;
      }
      field = jsonSafe(item, copy);
    } catch {
      // A getter that throws stays `UNSERIALIZABLE`.
    }
    fields.set(key, field);
  }
  return Object.fromEntries(fields);
}

/**
 * A copy of `value` as JSON would carry it (see {@link serialize}), with
 * every string in it, object keys included, run through `redact`. The
 * replacement happens on the parsed strings, never on the JSON text, so
 * nothing `redact` puts in a string can break the copy: numbers, booleans,
 * Sentry's IDs and the shape stay as they were. Two keys that redact to the
 * same text stay two (`[email]`, `[email] (2)`). Never throws: a part that can't be
 * copied becomes `"[unserializable]"`, and a string `redact` throws on
 * `"[redaction failed]"`, so Sentry never drops an event over it.
 */
export function redactStrings<T>(value: T, redact: Redact): T {
  let json: string | undefined;
  try {
    json = serialize(value);
  } catch {
    json = JSON.stringify(jsonSafe(value, { ancestors: [], budget: { nodes: 0, text: 0 } }));
  }
  const safeRedact: Redact = (text) => {
    try {
      return redact(text.replaceAll(ELEMENT_TEXT, "[$1]"));
    } catch {
      return REDACTION_FAILED;
    }
  };
  return JSON.parse(json ?? "null", (key, item) => {
    if (ROUTE_PARAMETER.test(key)) {
      // A sent span carries it as `{ type, value }`.
      return isPlainObject(item) && "value" in item
        ? { ...item, type: "string", value: PARAMETER }
        : PARAMETER;
    }
    if (isString(item)) {
      return ID_FIELD.test(key) && SENTRY_ID.test(item) ? item : safeRedact(item);
    }
    if (!isPlainObject(item)) {
      return item;
    }
    const fields = new Map<string, unknown>();
    for (const [fieldKey, field] of Object.entries(item)) {
      const name = safeRedact(fieldKey);
      let unique = name;
      for (let count = 2; fields.has(unique); count++) {
        unique = `${name} (${count})`;
      }
      fields.set(unique, field);
    }
    return Object.fromEntries(fields);
  });
}

/** What the SDK hands its transport: headers, and items of a header and a payload. */
type Envelope = [
  headers: object,
  items: Array<[header: { readonly type: string }, payload: unknown]>,
];

/**
 * Redacts what an envelope is about to send, in place. Spans, logs and
 * metrics travel many to an envelope: each is copied on its own, so a large
 * batch is never cut short. An attachment or a replay is no JSON and is
 * left alone (no app sends either).
 *
 * Most texts in an envelope repeat on every span (the release, the browser,
 * the page), so each is redacted once: this runs on the browser's main thread.
 */
function redactEnvelope(envelope: Envelope, redactText: Redact) {
  const redacted = new Map<string, string>();
  const redact: Redact = (text) => {
    const known = redacted.get(text);
    if (known !== undefined) {
      return known;
    }
    const result = redactText(text);
    redacted.set(text, result);
    return result;
  };
  const headers = envelope[0];
  if ("trace" in headers && isPlainObject(headers.trace) && isString(headers.trace.transaction)) {
    // A trace continued from an incoming `baggage` never passes `createDsc`.
    const transaction = redactStrings(headers.trace.transaction, redact);
    headers.trace = { ...headers.trace, transaction };
  }
  for (const item of envelope[1]) {
    const payload = item[1];
    if (!isPlainObject(payload) || /^(?:attachment|replay_recording)$/.test(item[0].type)) {
      continue;
    }
    item[1] = Array.isArray(payload.items)
      ? { ...payload, items: payload.items.map((entry) => redactStrings(entry, redact)) }
      : redactStrings(payload, redact);
  }
}

/**
 * Runs every string that leaves for Sentry through `redact`, so an app can
 * keep a secret that travels in its URLs out of it. `sentryInitOptions`
 * installs it from the `redact` every app must give.
 *
 * - Each envelope, right before the transport gets it: errors, spans, logs,
 *   metrics, sessions and the trace in its header. Spans never pass an event
 *   processor, and the SDK may still put a segment's new name on them after
 *   `beforeSendSpan`.
 * - Each event before that too, while its values are whole (after the event
 *   processors the SDK drops an error's `cause` and what a `Map` holds). The
 *   SDK's own `sdkProcessingMetadata` (scopes, never sent) is left as it is.
 * - The transaction name in the trace as it is made, because it also goes in
 *   the `baggage` header of outgoing requests and in a page's `<head>`.
 */
export function redactIntegration(redact: Redact): Integration {
  return {
    name: "Redact",
    processEvent(event) {
      const { sdkProcessingMetadata, ...sent } = event;
      const redacted = redactStrings(sent, redact);
      return sdkProcessingMetadata === undefined
        ? redacted
        : { ...redacted, sdkProcessingMetadata };
    },
    setup(client: SentryClient) {
      client.on("createDsc", (trace) => {
        if (trace.transaction !== undefined) {
          trace.transaction = redactStrings(trace.transaction, redact);
        }
      });
      client.on("beforeEnvelope", (envelope) => {
        redactEnvelope(envelope, redact);
      });
    },
  };
}
