import { signClientIp } from "@isbabyoutyet/backend/src/clientIp";
import { expect, test } from "vitest";

import { previewSearchSchema } from "@/lib/preview-baby";
import { redactBabyPublicIds, redactPersonalQuery, redactSecrets } from "@/lib/redact-sentry";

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

test.each([
  [
    "a preview",
    "/preview?name=Astrid&theme=mocha-mousse",
    "/preview?name=[text]&theme=mocha-mousse",
  ],
  [
    "a preview's card",
    "GET https://isbabyoutyet.com/og/preview?theme=x&babyBornMessage=Astrid+is+here!#top",
    "GET https://isbabyoutyet.com/og/preview?theme=x&babyBornMessage=[text]#top",
  ],
  [
    "the font request of a card",
    "https://fonts.googleapis.com/css2?family=Nunito:wght@900&text=Astrid%20%26%20O'Brien",
    "https://fonts.googleapis.com/css2?family=Nunito:wght@900&text=[text]",
  ],
  [
    "the request for the font's file",
    "https://fonts.gstatic.com/l/font?kit=XRXI3I6Li01BKofi&v=v32",
    "https://fonts.gstatic.com/l/font?kit=[text]&v=v32",
  ],
  ["a query without its ?", "name=Astrid&share=true", "name=[text]&share=true"],
  [
    "a link in a link",
    "redirect=%2Fpreview%3Fname%3DAstrid",
    "redirect=%2Fpreview%3Fname%3D[text]",
  ],
  [
    "a link encoded twice",
    "/login?r=%252Fpreview%253Fname%253DAstrid&x=1",
    "/login?r=%252Fpreview%253Fname%253D[text]&x=1",
  ],
])("the text in %s is cut out", (...[, text, redacted]) => {
  expect(redactSecrets(text)).toBe(redacted);
});

test.each([
  ["an error", "name=undefined is not valid"],
  ["another parameter", "/x?filename=a.png&context=b&username=c"],
  ["a sentence", "Set name=value in the file; text=plain works too"],
])("%s is left alone", (_name, text) => {
  expect(redactPersonalQuery(text)).toBe(text);
});

test("every free text a preview takes is cut out", () => {
  // The dates and choices: a new parameter is personal until it is listed here.
  const plain = new Set([
    "babyBorn",
    "birthJourney",
    "dueDate",
    "dueDateDisplayMode",
    "laborStarted",
    "settings",
    "share",
    "theme",
    "wentToHospital",
  ]);
  for (const name of previewSearchSchema.keyof().options) {
    const query = `?${name}=Astrid`;
    expect(redactSecrets(query)).toBe(plain.has(name) ? query : `?${name}=[text]`);
  }
});

test("a visitor's signed address is cut out, wherever it is", async () => {
  for (const ip of ["203.0.113.7", "2001:db8::7", "::ffff:203.0.113.7"]) {
    const signed = await signClientIp({ ip, secret: "secret" });
    expect(redactSecrets(signed)).toBe("[client-ip]");
    expect(redactSecrets(`{"x-client-ip":"${signed}"}`)).toBe('{"x-client-ip":"[client-ip]"}');
  }
  const commit = "Built from " + "ab".repeat(20);
  expect(redactSecrets(commit)).toBe(commit);
});

test("a long run of queries takes linear time", () => {
  const started = performance.now();
  redactSecrets("a".repeat(100_000));
  redactSecrets("a:".repeat(50_000));
  redactPersonalQuery("?name=".repeat(16_000));
  redactPersonalQuery("%2".repeat(50_000));
  expect(performance.now() - started).toBeLessThan(250);
});
