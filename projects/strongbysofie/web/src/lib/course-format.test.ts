import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { describe, expect, it } from "vitest";

import {
  courseDaysShort,
  courseStartDate,
  courseStartShort,
  lowestPrice,
  priceLabel,
  priceVatNote,
  sessionsPerWeekLabel,
  weekdayPlural,
} from "@/lib/course-format";
import { overwriteGetLocale } from "@/paraglide/runtime";

const [mamma] = PLACEHOLDER_COURSES;

describe("course-format", () => {
  it("formats dates and prices per locale", () => {
    if (!mamma) {
      throw new Error("missing placeholder course");
    }
    expect(courseStartDate(mamma, "sv")).toBe("19 januari 2027");
    expect(courseStartDate(mamma, "en")).toBe("19 January 2027");
    overwriteGetLocale(() => "sv");
    // No-break spaces throughout, so a price never breaks across lines.
    expect(priceLabel(1650, "sv")).toBe("1\u00A0650\u00A0kr");
    overwriteGetLocale(() => "en");
    expect(priceLabel(1650, "en")).toBe("SEK\u00A01,650");
    expect(lowestPrice(mamma)).toBe(960);
  });

  it("says whether prices include VAT, as the seller details do", () => {
    overwriteGetLocale(() => "sv");
    expect(priceVatNote({ ratePercent: 6, registered: true }, "sv")).toBe("Inkl. 6\u00A0% moms");
    expect(priceVatNote({ ratePercent: 6.5, registered: true }, "sv")).toBe(
      "Inkl. 6,5\u00A0% moms",
    );
    expect(priceVatNote({ registered: false }, "sv")).toBe("Ingen moms tillkommer");
    expect(priceVatNote(null, "sv")).toBeNull();
    overwriteGetLocale(() => "en");
    expect(priceVatNote({ ratePercent: 6, registered: true }, "en")).toBe("Incl. 6% VAT");
    expect(priceVatNote({ registered: false }, "en")).toBe("No VAT added");
    expect(priceVatNote(null, "en")).toBeNull();
  });

  it("has short forms for tight spaces", () => {
    if (!mamma) {
      throw new Error("missing placeholder course");
    }
    expect(courseStartShort(mamma, "sv")).toBe("19 jan.");
    expect(courseStartShort(mamma, "en")).toBe("19 Jan");
    expect(courseDaysShort(mamma, "sv")).toBe("tis & tors");
    expect(courseDaysShort(mamma, "en")).toBe("Tue & Thu");
  });

  it("names weekdays and session counts", () => {
    overwriteGetLocale(() => "sv");
    expect(weekdayPlural(2)).toBe("tisdagar");
    expect(sessionsPerWeekLabel(1)).toBe("1 gång i veckan");
    expect(sessionsPerWeekLabel(3)).toBe("3 gånger i veckan");
  });
});
