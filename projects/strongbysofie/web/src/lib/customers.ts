import type { BookingSummary } from "@/lib/admin-bookings";

/**
 * Customers are not stored anywhere: a customer is everyone who booked with
 * one email address, read off the bookings (`bookings.listAll`). A booking
 * made without an email is a customer of its own.
 */
export type Customer = {
  /** Every booking they made, newest first. */
  readonly bookings: ReadonlyArray<BookingSummary>;
  /** `null` for a booking made without one. */
  readonly email: string | null;
  /** Their email address, or `booking:<id>` for a booking without one: unique in the list. */
  readonly key: string;
  /** When they last booked, in ms. */
  readonly lastBookedAt: number;
  /** As on their latest booking. */
  readonly name: string;
};

/**
 * One customer per email address (and one per booking without one), the
 * one who booked most recently first. `bookings` come newest first, so a
 * customer's first booking in the list is their latest, and its name is
 * the one to show.
 */
export function customersFromBookings(bookings: ReadonlyArray<BookingSummary>) {
  const byKey = new Map<string, Array<BookingSummary>>();
  for (const booking of bookings) {
    const contact = booking.participant.contact;
    const key = contact.kind === "email" ? contact.email : `booking:${booking.id}`;
    const theirs = byKey.get(key);
    if (theirs) {
      theirs.push(booking);
    } else {
      byKey.set(key, [booking]);
    }
  }
  return [...byKey].flatMap(([key, theirs]): Array<Customer> => {
    const [latest] = theirs;
    return latest
      ? [
          {
            bookings: theirs,
            email:
              latest.participant.contact.kind === "email" ? latest.participant.contact.email : null,
            key,
            lastBookedAt: latest.createdAt,
            name: latest.participant.name,
          },
        ]
      : [];
  });
}
