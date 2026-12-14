import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { describe, expect, it } from "vitest";

import {
  courseStartDate,
  lowestPrice,
  priceLabel,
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
    // Swedish groups thousands with a no-break space.
    expect(priceLabel(1650, "sv")).toBe("1\u00A0650 kr");
    overwriteGetLocale(() => "en");
    expect(priceLabel(1650, "en")).toBe("SEK 1,650");
    expect(lowestPrice(mamma)).toBe(960);
  });

  it("names weekdays and session counts", () => {
    overwriteGetLocale(() => "sv");
    expect(weekdayPlural(2)).toBe("tisdagar");
    expect(sessionsPerWeekLabel(1)).toBe("1 gång i veckan");
    expect(sessionsPerWeekLabel(3)).toBe("3 gånger i veckan");
  });
});
