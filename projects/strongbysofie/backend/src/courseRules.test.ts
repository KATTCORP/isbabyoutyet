import { expect, test } from "vitest";
import { SLUG_PATTERN, courseSlug } from "./courseRules";

function slugOf(sv: string, startDate = "2027-01-19") {
  return courseSlug({ startDate, title: { en: "", sv } });
}

test("a course's address is its Swedish title without accents, and the year it starts", () => {
  expect(slugOf("Mammaträning vår")).toBe("mammatraning-var-2027");
  expect(slugOf("Tjejpasset höst", "2027-09-05")).toBe("tjejpasset-host-2027");
  expect(slugOf("  Thaiboxning & styrka: nybörjare!  ")).toBe("thaiboxning-styrka-nyborjare-2027");
  expect(slugOf("Café-pass É")).toBe("cafe-pass-e-2027");
});

test("the year isn't added to a title that already names it", () => {
  expect(slugOf("Mellandagspass 2026", "2026-12-29")).toBe("mellandagspass-2026");
});

test("a title with nothing to keep, or a start that isn't a date yet, still gives a valid address", () => {
  expect(slugOf("💕")).toBe("2027");
  expect(slugOf("💕", "")).toBe("kurs");
  expect(slugOf("Mammaträning", "snart")).toBe("mammatraning");
  for (const slug of [slugOf("💕"), slugOf("💕", ""), slugOf("Mammaträning vår")]) {
    expect(slug).toMatch(SLUG_PATTERN);
  }
});
