import { studioLocale } from "@marvetta/backend/src/i18n";
/**
 * "Add to calendar" for a booking: the `.ics` file (every booked session
 * of an order, so a course is one file) and Google Calendar links, built
 * from the booking link's view with the backend's pure `buildIcs`.
 */
import { api } from "@marvetta/backend/convex/_generated/api";
import type { BookingView } from "@marvetta/backend/convex/booking";
import type { StudioLocation } from "@marvetta/backend/convex/validators";
import { buildIcs, formatIcsUtc } from "@marvetta/backend/src/ics";
import { ConvexHttpClient } from "convex/browser";
import type { IcsEvent } from "@marvetta/backend/src/ics";

import { localizedIn } from "@/lib/format";
import { minuteNow } from "@/lib/now";
import { appOrigin } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A booking link's path on this site (`/kraftmuaythai/booking/{token}`). */
export function bookingPath(opts: { slug: string; token: string }): string {
  return `/${opts.slug}/booking/${opts.token}`;
}

/** Where the `.ics` file for a booking downloads from. */
export function bookingCalendarPath(token: string): string {
  return `/api/bookings/${token}/calendar`;
}

/** A location on one line, for calendars and maps ("Kraft, Hornsgatan 54, 118 46 Stockholm"). */
export function addressLine(location: StudioLocation | null): string {
  if (!location) {
    return "";
  }
  const city = [location.postcode, location.city].filter(Boolean).join(" ");
  return [location.venueName, location.street, city].filter(Boolean).join(", ");
}

/** Every booked session of `view` as a calendar event, cancelled ones marked so. */
export function bookingEvents(view: BookingView, locale: Locale): Array<IcsEvent> {
  const title = localizedIn(view.offering.title, locale);
  const url = `${appOrigin()}${bookingPath({ slug: view.studio.slug, token: view.token })}`;
  return view.sessions.map((session): IcsEvent => ({
    description: m.site_calendar_description({ studio: view.studio.name, url }, { locale }),
    endsAt: session.endsAt,
    location: addressLine(session.location),
    sequence: session.icsSequence,
    sessionId: session.sessionId,
    startsAt: session.startsAt,
    status:
      session.sessionStatus === "cancelled" || session.bookingStatus === "cancelled"
        ? "cancelled"
        : "confirmed",
    summary: m.site_calendar_summary({ studio: view.studio.name, title }, { locale }),
    url,
  }));
}

/** The booking's `.ics` file, in the client's language. */
function bookingIcs(view: BookingView, now: number): string {
  return buildIcs({
    // The client's language when the studio writes in it, else the studio's.
    events: bookingEvents(
      view,
      studioLocale({ studio: view.studio, wanted: view.customer.locale }),
    ),
    name: view.studio.name,
    now,
  });
}

/** A link that opens Google Calendar with the event filled in. */
export function googleCalendarUrl(event: IcsEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    dates: `${formatIcsUtc(event.startsAt)}/${formatIcsUtc(event.endsAt)}`,
    details: event.description,
    location: event.location,
    text: event.summary,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** A map search for an address. */
export function mapUrl(location: StudioLocation): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLine(location))}`;
}

/**
 * The response for `GET /api/bookings/{token}/calendar`: the `.ics` file,
 * or a 404 for a token that isn't a booking. Private: the token is the
 * client's key to their booking.
 *
 * @internal exported for tests
 */
export async function bookingCalendarResponse(opts: {
  now: number;
  read: (token: string) => Promise<BookingView | null>;
  token: string;
}): Promise<Response> {
  const view = await opts.read(opts.token);
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
  } satisfies Record<string, string>;
  if (!view) {
    return new Response("Not found", { headers, status: 404 });
  }
  return new Response(bookingIcs(view, opts.now), {
    headers: {
      ...headers,
      "Content-Disposition": `attachment; filename="${view.studio.slug}.ics"`,
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}

/** `GET /api/bookings/{token}/calendar`: reads the booking link from Convex, then {@link bookingCalendarResponse}. */
export async function serveBookingCalendar(token: string): Promise<Response> {
  const now = minuteNow();
  return await bookingCalendarResponse({
    now,
    read: async (key) =>
      await new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL).query(api.booking.byToken, {
        now,
        token: key,
      }),
    token,
  });
}
