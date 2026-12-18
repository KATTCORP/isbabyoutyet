import { expect, test } from "vitest";

import { redactBabyPublicIds, redactSecrets } from "@/lib/redact-sentry";

test.each([
  ["/baby/astrid-2027", "/baby/:publicId"],
  [
    "https://isbabyoutyet.com/baby/astrid-2027?ref=x#feed",
    "https://isbabyoutyet.com/baby/:publicId?ref=x#feed",
  ],
  ["GET /baby/astrid-2027/updates/k57abc/photo", "GET /baby/:publicId/updates/k57abc/photo"],
  ["/og/baby/astrid-2027", "/og/baby/:publicId"],
  ["/baby/%C3%A5sa-2027/settings", "/baby/:publicId/settings"],
  [
    "/login?redirect=%2Fbaby%2Fastrid-2027%2Fsettings",
    "/login?redirect=%2Fbaby%2F:publicId%2Fsettings",
  ],
  ["{ to: '/baby/astrid-2027' }", "{ to: '/baby/:publicId' }"],
  ["/login?r=%252Fbaby%252Fastrid-2027%252Fpost", "/login?r=%252Fbaby%252F:publicId%252Fpost"],
  ["/baby/%25C3%25A5sa-2027", "/baby/:publicId"],
])("a baby's public ID in %s is cut out", (text, redacted) => {
  expect(redactBabyPublicIds(text)).toBe(redacted);
});

test.each([
  ["the route's name", "/baby/$publicId/_auth/settings"],
  ["the parameterised path", "/baby/:publicId"],
  ["the web manifest", "/baby/manifest/k57abc"],
  ["the bare prefix", "/baby/"],
  ["other routes", "/preview /og /api/logs/convex"],
])("%s is left alone", (_name, text) => {
  expect(redactBabyPublicIds(text)).toBe(text);
});

test("what Sentry sees of a page loses the baby's name, and personal data too", () => {
  expect(
    [
      "GET /baby/astrid-2027",
      "https://isbabyoutyet.com/baby/astrid-2027/login",
      "push failed for anna@x.se at /baby/astrid-2027",
    ].map(redactSecrets),
  ).toEqual([
    "GET /baby/:publicId",
    "https://isbabyoutyet.com/baby/:publicId/login",
    "push failed for [email] at /baby/:publicId",
  ]);
});
