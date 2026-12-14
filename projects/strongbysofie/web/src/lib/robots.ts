/** Auth and signed-in pages stay out of search results. */
export function noIndexMeta() {
  return [{ content: "noindex, nofollow", name: "robots" }];
}

export function noIndexHeaders() {
  return { "X-Robots-Tag": "noindex, nofollow" } satisfies Record<string, string>;
}
