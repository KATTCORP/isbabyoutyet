import { addEventProcessor } from "@sentry/tanstackstart-react";

/**
 * Runs every event (errors and transactions, with their breadcrumbs, spans
 * and URLs) through `redact` as JSON text before it is sent, so an app can
 * keep a secret that travels in its URLs out of Sentry. `redact` must
 * return valid JSON: replace what it matches with plain text.
 */
export function redactEvents(redact: (json: string) => string) {
  addEventProcessor((event) => JSON.parse(redact(JSON.stringify(event))));
}
