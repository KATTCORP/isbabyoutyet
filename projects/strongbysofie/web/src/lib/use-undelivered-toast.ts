import { useEffect } from "react";
import type { RefObject } from "react";
import { toast } from "sonner";

import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";

/** The one toast about a booking's confirmation. */
const TOAST_ID = "booking-confirmation-undelivered";

/**
 * A toast while a booking's confirmation hasn't arrived, on a page that
 * loads so too. It can't be closed: it goes (with sonner's own exit) when the
 * trouble is over, the page is left or the dialog its button opens is up
 * (`fixing`), and is back once that is closed with nothing fixed. Its button
 * presses the page's own (`fixButton`). When no other address may be given
 * there is nothing to do about it here, so then it can be closed. The
 * external system is sonner.
 *
 * `undeliveredTo` is the address it didn't reach, `null` when nothing is wrong.
 */
export function useUndeliveredToast(opts: {
  /** Whether another address may be given (`BookingView.canChangeEmail`). */
  canChangeEmail: boolean;
  fixButton: RefObject<HTMLButtonElement | null>;
  /** Whether the dialog is up, until it is fully closed. */
  fixing: boolean;
  undeliveredTo: string | null;
}) {
  const canChangeEmail = opts.canChangeEmail;
  const fixButton = opts.fixButton;
  const undeliveredTo = opts.fixing ? null : opts.undeliveredTo;
  useEffect(() => {
    if (undeliveredTo === null) {
      return undefined;
    }
    toast.error(m.booking_confirmation_failed(), {
      action: canChangeEmail
        ? {
            label: m.booking_fix_email_action(),
            onClick: (event) => {
              // Opening the dialog takes it away, not the press itself.
              event.preventDefault();
              // Leave the toast first: sonner gives the focus back to where it was before.
              event.currentTarget.blur();
              fixButton.current?.click();
            },
          }
        : undefined,
      closeButton: !canChangeEmail,
      description: canChangeEmail
        ? undeliveredTo
        : m.booking_confirmation_failed_contact({ contact: CONTACT_EMAIL, email: undeliveredTo }),
      dismissible: !canChangeEmail,
      duration: Number.POSITIVE_INFINITY,
      id: TOAST_ID,
      // On this toast only: the site's others are black.
      richColors: true,
    });
    return () => {
      toast.dismiss(TOAST_ID);
    };
  }, [canChangeEmail, fixButton, undeliveredTo]);
}
