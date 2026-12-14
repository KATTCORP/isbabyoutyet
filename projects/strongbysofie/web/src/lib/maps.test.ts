import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import { googleMapsUrl } from "@/lib/maps";

test("links a venue to a Google Maps search for its name and full address", () => {
  const url = new URL(googleMapsUrl(MALMO_MUAY_THAI));
  expect(url.origin + url.pathname).toBe("https://www.google.com/maps/search/");
  expect(url.searchParams.get("api")).toBe("1");
  expect(url.searchParams.get("query")).toBe("Malmö Muay Thai, Barkgatan 9, Malmö");
});
