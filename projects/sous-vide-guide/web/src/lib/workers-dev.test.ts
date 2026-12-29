import { expect, test } from "vitest";

import { withoutWorkersDevIndexing } from "./workers-dev";

test.each([
  ["https://sous-vide-guide.alexander-8bb.workers.dev/", "noindex"],
  ["https://pr-a-1b2c3d-sous-vide-guide.alexander-8bb.workers.dev/?unit=f", "noindex"],
  ["https://sous-vide.katt.dev/", null],
  ["https://sous-vide-guide-git-main-alex-katts-projects.vercel.app/", null],
  ["https://workers.dev.example.com/?from=a.workers.dev", null],
])("%s answers X-Robots-Tag: %s", (url, expected) => {
  const response = withoutWorkersDevIndexing(
    new Response("page", { headers: { vary: "Cookie" }, status: 404 }),
    new Request(url),
  );

  expect(response.headers.get("x-robots-tag")).toBe(expected);
  expect(response.headers.get("vary")).toBe("Cookie");
  expect(response.status).toBe(404);
});
