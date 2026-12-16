import { toPublicStudio } from "@marvetta/backend/convex/publicDto";
import type { LocalizedText } from "@marvetta/backend/convex/validators";
import { expect, test } from "vitest";

import { studioDescription, studioHead, studioJsonLd } from "@/lib/studio-seo";
import { publicSessionFixture } from "@/test/publicFixtures";
import { studioDoc } from "@/test/studioFixtures";

test("a description falls back from the tagline to the about text to a sentence", () => {
  const studio = toPublicStudio(studioDoc());
  expect(studioDescription({ locale: "sv", studio })).toBe("Thaiboxning på Södermalm");
  const blank: LocalizedText = { en: "", sv: "" };
  expect(studioDescription({ locale: "en-GB", studio: { ...studio, tagline: blank } })).toBe(
    "Thai boxing for everyone on Södermalm.",
  );
  expect(
    studioDescription({ locale: "en-GB", studio: { ...studio, about: blank, tagline: blank } }),
  ).toBe("Book classes, courses and personal training with Kraft Muay Thai.");
});

test("a studio without a handle stays out of search; JSON-LD names what the studio has", () => {
  const studio = toPublicStudio(studioDoc({ handle: null, location: null }));
  const head = studioHead({
    description: "d",
    jsonLd: null,
    locale: "en-GB",
    path: "/schedule",
    studio,
    title: "t",
  });
  expect(head.links).toEqual([
    { href: "https://marvetta.com/c-k7m2qp/schedule", rel: "canonical" },
  ]);
  expect(head.meta).toContainEqual({ content: "noindex, nofollow", name: "robots" });

  const jsonLd = studioJsonLd({
    locale: "en-GB",
    sessions: [
      publicSessionFixture({
        availability: "cancelled",
        spotsLeft: 0,
        title: { en: "Class", sv: "Pass" },
      }),
    ],
    studio: { ...studio, contact: { email: null, instagram: null, phone: "+46 8 123" } },
  });
  expect(jsonLd).toMatchObject({ address: undefined, email: undefined, telephone: "+46 8 123" });
  expect(jsonLd.event[0]).toMatchObject({
    eventStatus: "https://schema.org/EventCancelled",
    location: { name: "Kraft Muay Thai" },
    offers: { availability: "https://schema.org/SoldOut", price: "200.00", priceCurrency: "SEK" },
  });
});
