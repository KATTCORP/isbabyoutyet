import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

/** The address the dialog was opened for, and whether it is up or on its way out. */
type Fixing = { readonly email: string; readonly open: boolean };

/** What the dialog and the button that opens it need. */
export type FixEmail = {
  readonly close: () => void;
  /** The address the dialog shows; `null` once it is fully closed. */
  readonly email: string | null;
  readonly isOpen: boolean;
  /** The dialog's exit has ended. */
  readonly onClosed: () => void;
  readonly open: () => void;
};

/**
 * A booking's confirmation that didn't reach `undeliveredTo` (`null`: nothing
 * to fix): the dialog to correct the address, and the toast that opens it.
 *
 * The toast can't be closed. It goes while the dialog is up, when there is
 * nothing left to fix and when the page is left, and is back once the dialog
 * has closed with nothing fixed. The dialog closes by itself when there is
 * nothing left to fix (saved, paid, cancelled), and keeps the address it was
 * opened for until its exit has ended. The external system is sonner.
 */
export function useFixEmail(undeliveredTo: string | null): FixEmail {
  const [fixing, setFixing] = useState<Fixing | null>(null);
  const toastFor = fixing === null ? undeliveredTo : null;
  // Its words follow the language link, which leaves the page in place.
  const locale = useLocale();
  useEffect(() => {
    if (toastFor === null) {
      return undefined;
    }
    // Sonner leaves it pressable while it fades out.
    let live = true;
    const id = toast.error(m.booking_confirmation_failed({}, { locale }), {
      action: {
        label: m.booking_fix_email_action({}, { locale }),
        onClick: (event) => {
          // The dialog opening takes it away, not the press. And leave it
          // first: sonner gives the focus back to where it was before.
          event.preventDefault();
          event.currentTarget.blur();
          if (live) {
            setFixing({ email: toastFor, open: true });
          }
        },
      },
      // The size of a finger.
      actionButtonStyle: { height: "2.75rem" },
      description: toastFor,
      dismissible: false,
      duration: Number.POSITIVE_INFINITY,
      // On this toast only: the site's others are black.
      richColors: true,
    });
    return () => {
      live = false;
      toast.dismiss(id);
    };
  }, [locale, toastFor]);
  return {
    close: () => {
      setFixing((now) => now && { ...now, open: false });
    },
    email: fixing?.email ?? null,
    isOpen: fixing !== null && fixing.open && fixing.email === undeliveredTo,
    onClosed: () => {
      setFixing(null);
    },
    open: () => {
      if (undeliveredTo !== null) {
        setFixing({ email: undeliveredTo, open: true });
      }
    },
  };
}
