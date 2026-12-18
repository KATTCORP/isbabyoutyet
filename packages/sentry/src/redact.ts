import { addEventProcessor } from "@sentry/tanstackstart-react";
import { isPlainObject, isString } from "@workspace/runtime/guards";
import type { JsonValue } from "@workspace/runtime/json";

/** Cuts secrets and personal data out of one string. */
export type Redact = (text: string) => string;

/** What stands in for a value that can't be copied (a getter that throws, say). */
const UNSERIALIZABLE = "[unserializable]";

/** How deep {@link jsonSafe} looks for the part of a value that can't be copied. */
const MAX_SAFE_DEPTH = 10;

/** An object being copied, and what was put in its place (the holder of its fields). */
type Ancestor = { readonly copy: object; readonly original: object };

/**
 * `value` as JSON, with what JSON can't carry made plain: an `Error` as its
 * name, message, stack and own fields, a `Map` as its entries, a `Set` as
 * its values, a `BigInt` as `"12n"`, and a cycle as `"[Circular]"` (one
 * object in two places is copied twice). Throws what `JSON.stringify` throws
 * (a getter that throws, a `toJSON` that never ends).
 */
function serialize<V>(value: V) {
  const ancestors: Array<Ancestor> = [];
  return JSON.stringify(value, function replace(_key, item) {
    const tag = Object.prototype.toString.call(item);
    if (tag === "[object BigInt]") {
      return `${String(item)}n`;
    }
    let copy = item;
    if (tag === "[object Error]") {
      copy = { message: item.message, name: item.name, stack: item.stack, ...item };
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

/**
 * A JSON copy of `value` that is always made: where a part of it can't be
 * serialized, that part (not the whole) becomes `"[unserializable]"`.
 */
function jsonSafe<V>(value: V, depth: number): JsonValue {
  try {
    const json = serialize(value);
    return json === undefined ? null : JSON.parse(json);
  } catch {
    if (depth >= MAX_SAFE_DEPTH) {
      return UNSERIALIZABLE;
    }
    if (Array.isArray(value)) {
      return value.map((item) => jsonSafe(item, depth + 1));
    }
    if (!isPlainObject(value)) {
      return UNSERIALIZABLE;
    }
    const fields = new Map<string, JsonValue>();
    for (const key of Object.keys(value)) {
      let field: JsonValue = UNSERIALIZABLE;
      try {
        field = jsonSafe(value[key], depth + 1);
      } catch {
        // A getter that throws stays `UNSERIALIZABLE`.
      }
      fields.set(key, field);
    }
    return Object.fromEntries(fields);
  }
}

/**
 * A copy of `value` as JSON would carry it (see {@link serialize}), with
 * every string in it, object keys included, run through `redact`. The
 * replacement happens on the parsed strings, never on the JSON text, so
 * nothing `redact` puts in a string can break the copy: numbers, booleans
 * and the shape stay as they were. Two keys that redact to the same text
 * stay two (`[email]`, `[email] (2)`). Never throws: a part that can't be
 * copied becomes `"[unserializable]"`, so Sentry never drops an event over it.
 */
export function redactStrings<T>(value: T, redact: Redact): T {
  let json: string | undefined;
  try {
    json = serialize(value);
  } catch {
    json = JSON.stringify(jsonSafe(value, 0));
  }
  return JSON.parse(json ?? "null", (_key, item) => {
    if (isString(item)) {
      return redact(item);
    }
    if (!isPlainObject(item)) {
      return item;
    }
    const fields = new Map<string, unknown>();
    for (const [key, field] of Object.entries(item)) {
      const name = redact(key);
      let unique = name;
      for (let count = 2; fields.has(unique); count++) {
        unique = `${name} (${count})`;
      }
      fields.set(unique, field);
    }
    return Object.fromEntries(fields);
  });
}

/**
 * Runs every event (errors and transactions, with their breadcrumbs, spans
 * and URLs) through `redact`, one string at a time, before it is sent, so
 * an app can keep a secret that travels in its URLs out of Sentry. The
 * SDK's own `sdkProcessingMetadata` (scopes, never sent) is left as it is.
 */
export function redactEvents(redact: Redact) {
  addEventProcessor((event) => {
    const { sdkProcessingMetadata, ...sent } = event;
    const redacted = redactStrings(sent, redact);
    return sdkProcessingMetadata === undefined ? redacted : { ...redacted, sdkProcessingMetadata };
  });
}
