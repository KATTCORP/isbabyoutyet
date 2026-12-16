import { expect, test } from "vitest";

import { noIndexMeta, privatePageHeaders } from "@/lib/robots";

test("private pages stay out of search results and shared caches", () => {
  expect(noIndexMeta()).toEqual([{ content: "noindex, nofollow", name: "robots" }]);
  expect(privatePageHeaders()).toEqual({
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
  });
});
