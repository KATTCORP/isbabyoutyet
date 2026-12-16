import { expect, test } from "vitest";

import {
  actionLabel,
  dayHeading,
  kindName,
  kindTitle,
  offeringWhen,
  spotsText,
} from "@/components/site/site-text";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const sv = { locale: "sv" } as const satisfies { locale: Locale };

test("a session's state in a few words", () => {
  const words = (availability: "cancelled" | "full" | "open" | "started", spotsLeft: number) =>
    spotsText({ locale: "sv", session: { availability, spotsLeft } });
  expect(words("open", 1)).toBe(m.site_spots_left_one({}, sv));
  expect(words("open", 4)).toBe(m.site_spots_left({ count: 4 }, sv));
  expect(words("full", 0)).toBe(m.site_full({}, sv));
  expect(words("started", 3)).toBe(m.site_started({}, sv));
  expect(words("cancelled", 3)).toBe(m.site_cancelled({}, sv));
});

test("what each button says", () => {
  expect(
    (["book", "waitlist", "paused", "cancelled", "closed"] as const).map((action) =>
      actionLabel(action, "en-GB"),
    ),
  ).toEqual(["Book", "Join the waiting list", "Booking paused", "Cancelled", "Closed"]);
});

test("kinds, days and when an offering happens, in the page's language", () => {
  expect([kindTitle("pt", "sv"), kindName("course", "en-GB")]).toEqual([
    "Personlig träning",
    "Course",
  ]);
  expect(dayHeading({ date: "2026-12-16", locale: "en-GB", today: "2026-12-15" })).toBe("Tomorrow");
  expect(dayHeading({ date: "2026-12-17", locale: "sv", today: "2026-12-15" })).toBe(
    "torsdag 17 december",
  );
  expect(
    offeringWhen({ locale: "en-GB", offering: { course: null, weekly: null }, timeZone: "UTC" }),
  ).toBeNull();
});
