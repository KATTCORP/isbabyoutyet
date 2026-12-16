import { expect, test } from "vitest";

import { marketingHead, pageTitle } from "@/lib/marketing-seo";

test("a marketing page's title, description, canonical URL and sharing card", () => {
  const head = marketingHead({
    description: "No monthly fee.",
    locale: "sv",
    path: "/pricing",
    title: pageTitle("Priser"),
  });
  expect(head.links).toEqual([{ href: "https://marvetta.com/pricing", rel: "canonical" }]);
  expect(head.meta).toEqual(
    expect.arrayContaining([
      { title: "Priser · Marvetta" },
      { content: "No monthly fee.", name: "description" },
      { content: "https://marvetta.com/pricing", property: "og:url" },
      { content: "https://marvetta.com/og.png", property: "og:image" },
      { content: "sv_SE", property: "og:locale" },
      { content: "en_GB", property: "og:locale:alternate" },
      { content: "summary_large_image", name: "twitter:card" },
    ]),
  );
});
