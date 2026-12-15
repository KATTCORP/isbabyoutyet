import { expect, test } from "vitest";

import { PHOTO_WIDTHS, photoSources } from "@/lib/photo-url";
import type { Photo } from "@/lib/photos";

function photoOfWidth(width: number): Photo {
  return { alt: () => "", height: width * 2, src: "/photos/a b.webp", width };
}

function widthsIn(srcSet: string | null): ReadonlyArray<number> {
  return (srcSet ?? "")
    .split(", ")
    .filter((candidate) => candidate !== "")
    .map((candidate) => Number(candidate.split(" ").at(-1)?.replace("w", "")));
}

test("without the optimizer a photo is the file it is", () => {
  expect(photoSources(photoOfWidth(1200), false)).toEqual({
    src: "/photos/a b.webp",
    srcSet: null,
  });
});

test("the optimizer is never asked for a photo wider than its file", () => {
  const sources = photoSources(photoOfWidth(1100), true);

  expect(widthsIn(sources.srcSet)).toEqual(PHOTO_WIDTHS.filter((width) => width <= 1100));
  expect(sources.src).toContain("w=1080");
});

test("every width offered is one Vercel is configured to allow", () => {
  const offered = widthsIn(photoSources(photoOfWidth(5000), true).srcSet);

  expect(offered).toEqual(PHOTO_WIDTHS);
});

test("the file's path survives as a query parameter", () => {
  const url = new URL(photoSources(photoOfWidth(1200), true).src, "https://example.test");

  expect(url.pathname).toBe("/_vercel/image");
  expect(url.searchParams.get("url")).toBe("/photos/a b.webp");
});

test("a photo narrower than every allowed width is served as it is", () => {
  expect(photoSources(photoOfWidth(200), true)).toEqual({ src: "/photos/a b.webp", srcSet: null });
});
