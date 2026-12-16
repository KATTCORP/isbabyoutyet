/** Auth and signed-in pages stay out of search results. */
export function noIndexMeta() {
  return [{ content: "noindex, nofollow", name: "robots" }];
}

export function noIndexHeaders() {
  return { "X-Robots-Tag": "noindex, nofollow" } satisfies Record<string, string>;
}

/** A private page (a booking link): never indexed, never cached by anything shared. */
export function privatePageHeaders() {
  return { ...noIndexHeaders(), "Cache-Control": "private, no-store" } satisfies Record<
    string,
    string
  >;
}
