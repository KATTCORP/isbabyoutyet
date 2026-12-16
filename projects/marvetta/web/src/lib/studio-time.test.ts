import { expect, test } from "vitest";

import { otherClock, zoneCity } from "@/lib/studio-time";

const AT = Date.UTC(2026, 11, 15, 17, 30);

test("a zone's city, and the visitor's clock only when it reads differently", () => {
  expect(zoneCity("Europe/Stockholm")).toBe("Stockholm");
  expect(zoneCity("America/New_York")).toBe("New York");
  expect(zoneCity("UTC")).toBe("UTC");
  const studio = { at: AT, timeZone: "Europe/Stockholm" } as const satisfies Pick<
    Parameters<typeof otherClock>[0],
    "at" | "timeZone"
  >;
  expect(otherClock({ ...studio, viewerTimeZone: null })).toBeNull();
  expect(otherClock({ ...studio, viewerTimeZone: "Europe/Stockholm" })).toBeNull();
  expect(otherClock({ ...studio, viewerTimeZone: "Europe/Berlin" })).toBeNull();
  expect(otherClock({ ...studio, viewerTimeZone: "Europe/London" })).toBe("Europe/London");
});
