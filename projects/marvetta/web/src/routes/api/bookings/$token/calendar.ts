import { createFileRoute } from "@tanstack/react-router";

import { serveBookingCalendar } from "@/lib/booking-calendar";

/** A booking's `.ics` file (every session of it), from the booking link's token. */
export const Route = createFileRoute("/api/bookings/$token/calendar")({
  server: {
    handlers: {
      GET: (opts) => serveBookingCalendar(opts.params.token),
    },
  },
});
