import type { BookingView } from "@marvetta/backend/convex/booking";
import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexHttpClient } from "convex/browser";
import { getFunctionName } from "convex/server";
import { expect, test, vi } from "vitest";

import {
  addressLine,
  bookingCalendarResponse,
  bookingEvents,
  googleCalendarUrl,
  mapUrl,
  serveBookingCalendar,
} from "@/lib/booking-calendar";
import { bookingViewFixture, TOKEN } from "@/test/publicFixtures";
import { FIXTURE_NOW, fixedClockResource, SESSIONS, studioDoc } from "@/test/studioFixtures";

const view = bookingViewFixture({ session: SESSIONS.womenThursday, token: TOKEN });

test("a booking's sessions as calendar events, cancelled ones marked", () => {
  const cancelled: BookingView = {
    ...view,
    sessions: [...view.sessions, { ...view.sessions[0]!, sessionStatus: "cancelled" as const }],
  };
  const events = bookingEvents(cancelled, "en-GB");
  expect(events.map((event) => event.status)).toEqual(["confirmed", "cancelled"]);
  expect(events[0]).toMatchObject({
    location: "Kraft, Hornsgatan 54, 118 46 Stockholm",
    sessionId: SESSIONS.womenThursday._id,
    summary: "Women's training · Kraft Muay Thai",
    url: `https://example.test/kraftmuaythai/booking/${TOKEN}`,
  });
  const google = new URL(googleCalendarUrl(events[0]!));
  expect(google.searchParams.get("dates")).toBe("20261217T170000Z/20261217T180000Z");
  expect(google.searchParams.get("text")).toBe("Women's training · Kraft Muay Thai");
});

test("addresses on one line, and a map search for them", () => {
  expect(addressLine(null)).toBe("");
  const location = studioDoc().location!;
  expect(addressLine({ ...location, postcode: "", venueName: "" })).toBe(
    "Hornsgatan 54, Stockholm",
  );
  expect(mapUrl(location)).toContain("query=Kraft%2C%20Hornsgatan%2054");
});

test("the .ics download: the file for a booking, a 404 for anything else, never cached", async () => {
  const found = await bookingCalendarResponse({
    now: FIXTURE_NOW,
    read: async () => view,
    token: TOKEN,
  });
  expect(found.status).toBe(200);
  expect(found.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
  expect(found.headers.get("Content-Disposition")).toBe('attachment; filename="kraftmuaythai.ics"');
  expect(found.headers.get("Cache-Control")).toBe("private, no-store");
  const body = await found.text();
  expect(body).toContain(`UID:${SESSIONS.womenThursday._id}@marvetta.com`);
  // In the client's language (Maja books in Swedish).
  expect(body).toContain("SUMMARY:Tjejträning · Kraft Muay Thai");

  const missing = await bookingCalendarResponse({
    now: FIXTURE_NOW,
    read: async () => null,
    token: "x",
  });
  expect(missing.status).toBe(404);
  expect(missing.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
});

test("the .ics is in the studio's language when it doesn't write in the client's", async () => {
  const english = await bookingCalendarResponse({
    now: FIXTURE_NOW,
    read: async () => ({
      ...view,
      studio: { ...view.studio, defaultLocale: "en-GB", languages: ["en-GB"] },
    }),
    token: TOKEN,
  });
  // Maja booked in Swedish, but the studio has stopped writing Swedish.
  expect(await english.text()).toContain("SUMMARY:Women's training · Kraft Muay Thai");
});

test("the route reads the booking link from Convex at the current minute", async () => {
  using _clock = fixedClockResource();
  const query = vi.spyOn(ConvexHttpClient.prototype, "query").mockResolvedValue(view);

  const response = await serveBookingCalendar(TOKEN);

  expect(response.status).toBe(200);
  expect(getFunctionName(query.mock.calls[0]![0])).toBe(getFunctionName(api.booking.byToken));
  expect(query.mock.calls[0]![1]).toEqual({ now: FIXTURE_NOW, token: TOKEN });
  query.mockRestore();
});
