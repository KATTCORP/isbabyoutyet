import { expect, test } from "vitest";

import { minuteNow } from "@/lib/now";
import { fixedClockResource } from "@/test/studioFixtures";

test("now is rounded down to the minute so reads share a cache entry", () => {
  using _clock = fixedClockResource(Date.UTC(2026, 11, 15, 9, 41, 37, 512));
  expect(minuteNow()).toBe(Date.UTC(2026, 11, 15, 9, 41));
});
