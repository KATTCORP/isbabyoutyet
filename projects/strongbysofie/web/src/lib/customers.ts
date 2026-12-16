import type { BookingSummary } from "@/lib/admin-bookings";

/**
 * Customers are not stored anywhere: a customer is everyone who booked with
 * one email address, read off the bookings (`bookings.listAll`).
 */
export type Customer = {
  /** Every booking they made, newest first. */
  readonly bookings: ReadonlyArray<BookingSummary>;
  readonly email: string;
  /** When they last booked, in ms. */
  readonly lastBookedAt: number;
  /** As on their latest booking. */
  readonly name: string;
  /** As on their latest booking: E.164. */
  readonly phone: string;
};

/**
 * One customer per email address, the one who booked most recently first.
 * `bookings` come newest first, so a customer's first booking in the list
 * is their latest, and its name and phone are the ones to show.
 */
export function customersFromBookings(bookings: ReadonlyArray<BookingSummary>) {
  const byEmail = new Map<string, Array<BookingSummary>>();
  for (const booking of bookings) {
    const theirs = byEmail.get(booking.participant.email);
    if (theirs) {
      theirs.push(booking);
    } else {
      byEmail.set(booking.participant.email, [booking]);
    }
  }
  return [...byEmail.values()].flatMap((theirs): Array<Customer> => {
    const [latest] = theirs;
    return latest
      ? [
          {
            bookings: theirs,
            email: latest.participant.email,
            lastBookedAt: latest.createdAt,
            name: latest.participant.name,
            phone: latest.participant.phone,
          },
        ]
      : [];
  });
}
