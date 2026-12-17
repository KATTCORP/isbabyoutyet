import { addEventProcessor } from "@sentry/tanstackstart-react";
import { isPlainObject, isString } from "@workspace/runtime/guards";

/** Cuts secrets and personal data out of one string. */
export type Redact = (text: string) => string;

/**
 * A copy of `value` as JSON would carry it, with every string in it (object
 * keys included) run through `redact`. The replacement happens on the
 * parsed strings, never on the JSON text, so nothing `redact` puts in a
 * string can break the copy: numbers, booleans and the shape stay as they
 * were. A cycle becomes `"[Circular]"`; what JSON drops (`undefined`,
 * functions) is dropped.
 */
export function redactStrings<T>(value: T, redact: Redact): T {
  const ancestors: Array<unknown> = [];
  const json = JSON.stringify(value, function replace(_key, item) {
    if (!isPlainObject(item) && !Array.isArray(item)) {
      return item;
    }
    // `this` is the object holding `item`: drop the ancestors that aren't above it.
    while (ancestors.length > 0 && ancestors.at(-1) !== this) {
      ancestors.pop();
    }
    if (ancestors.includes(item)) {
      return "[Circular]";
    }
    ancestors.push(item);
    return item;
  });
  return JSON.parse(json, (_key, item) => {
    if (isString(item)) {
      return redact(item);
    }
    if (isPlainObject(item)) {
      return Object.fromEntries(Object.entries(item).map(([key, field]) => [redact(key), field]));
    }
    return item;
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
