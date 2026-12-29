/**
 * Sentry's server SDK (`wrapFetchWithSentry`) writes the request's trace
 * into every page's `<head>` (`<meta name="sentry-trace">` and
 * `<meta name="baggage">`), so the browser continues that trace. A page the
 * CDN shares would hand one request's trace to every visitor who gets the
 * copy, and every page load from it would join that one trace. A shared
 * page goes without: each visitor's browser starts a trace of its own.
 */

/** What Sentry's `getTraceMetaTags` writes: one tag per trace header. */
const TRACE_META = /<meta name="(?:sentry-trace|baggage|traceparent)" content="[^"]*"\/>/g;

/**
 * `response` without Sentry's trace `<meta>` tags when it is HTML the CDN
 * may share; any other response as it is. Wraps the Sentry-wrapped server
 * entry, which adds them after the app's own steps have run:
 *
 * ```ts
 * const app = wrapFetchWithSentry({ fetch });
 * export default createServerEntry({
 *   fetch: async (request, opts) => withoutSharedTraceMeta(await app.fetch(request, opts)),
 * });
 * ```
 *
 * Sentry adds the tags inside one chunk of the stream, so each chunk is
 * cleaned on its own.
 */
export function withoutSharedTraceMeta(response: Response) {
  const html = response.headers.get("content-type")?.startsWith("text/html") ?? false;
  // Vercel's or Cloudflare's CDN may keep it: it has a CDN header that isn't private.
  const cdn =
    response.headers.get("vercel-cdn-cache-control") ??
    response.headers.get("cloudflare-cdn-cache-control");
  const shared = cdn !== null && !/\b(?:private|no-store)\b/.test(cdn);
  if (!html || !shared || response.body === null) {
    return response;
  }
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const body = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      flush(controller) {
        const rest = decoder.decode();
        if (rest !== "") {
          controller.enqueue(encoder.encode(rest));
        }
      },
      transform(chunk, controller) {
        const text = decoder.decode(chunk, { stream: true }).replaceAll(TRACE_META, "");
        controller.enqueue(encoder.encode(text));
      },
    }),
  );
  const cleaned = new Response(body, response);
  cleaned.headers.delete("content-length");
  return cleaned;
}
