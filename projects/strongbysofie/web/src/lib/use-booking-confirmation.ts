import type { BookingConfirmation } from "@strongbysofie/backend/src/bookings";
import { useState } from "react";

/** What the booking page remembers of a booking it just made. */
export type BookingConfirmationState = {
  /** `null` until a booking is made on this visit. */
  readonly confirmation: BookingConfirmation | null;
  readonly showConfirmation: (confirmation: BookingConfirmation) => void;
};

/**
 * Audited state seam for the booking page: what `bookings.start` answered,
 * held in the page's memory and nowhere else.
 *
 * The usual homes for state don't fit it. Nobody can read a booking back
 * (no account, no token, no public query), so it can't come from a query;
 * and it must not be in the URL, the history entry or storage, where it
 * would outlive the visit or travel with a shared link. So it lives here
 * until the page is left or reloaded, which is exactly when it should go.
 * The confirmation email is the participant's lasting record.
 */
export function useBookingConfirmation(): BookingConfirmationState {
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  return { confirmation, showConfirmation: setConfirmation };
}
