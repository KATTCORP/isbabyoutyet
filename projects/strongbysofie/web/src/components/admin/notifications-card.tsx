import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Spinner } from "@workspace/ui/components/spinner";
import { Switch } from "@workspace/ui/components/switch";
import { Ask } from "@workspace/ui-patterns/ask";
import { useTransition } from "react";
import { toast } from "sonner";

import { m } from "@/paraglide/messages";

/**
 * "Mejl om bokningar" at `/admin/settings` (`#notifications`, which the
 * notification email's last line links to): whether the signed-in admin
 * gets the email about each new booking. Their own setting only; the
 * switch shows what is saved, and waits while a change is on its way.
 * Turning them off asks first ("Stäng av" / "Avbryt"); "Avbryt" saves
 * nothing. Turning them on again doesn't ask.
 */
export function NotificationsCard(props: {
  /** Whether this admin gets the emails now. */
  bookingNotifications: boolean;
  onChange: (bookingNotifications: boolean) => Promise<void>;
}) {
  const [saving, startSaving] = useTransition();
  return (
    <section
      className="max-w-2xl space-y-4 rounded-lg border border-border p-4 sm:p-6"
      id="notifications"
    >
      <h2 className="font-display text-2xl uppercase">{m.admin_notifications_title()}</h2>
      <p className="text-muted-foreground">{m.admin_notifications_intro()}</p>
      <Ask
        renderModal={(question) => (
          <AlertDialog
            onOpenChange={(open) => {
              if (!open) {
                question.answer(false);
              }
            }}
            open={question.open}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{m.admin_notifications_off_title()}</AlertDialogTitle>
                <AlertDialogDescription>{m.admin_notifications_off_body()}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{m.admin_notifications_off_cancel()}</AlertDialogCancel>
                <AlertDialogAction onClick={() => question.answer(true)}>
                  {m.admin_notifications_off_confirm()}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      >
        {(ask) => (
          <label className="flex cursor-pointer items-center gap-3 font-semibold">
            <Switch
              checked={props.bookingNotifications}
              disabled={saving}
              onCheckedChange={async (next) => {
                // Asked outside the transition: its updates (the open dialog) would wait for it to end.
                if (!next && !(await ask())) {
                  return;
                }
                startSaving(async () => {
                  await props.onChange(next).then(
                    () => {
                      toast.success(
                        next
                          ? m.admin_notifications_turned_on()
                          : m.admin_notifications_turned_off(),
                      );
                    },
                    () => {
                      toast.error(m.admin_notifications_failed());
                    },
                  );
                });
              }}
            />
            {m.admin_notifications_switch()}
            {saving ? <Spinner className="size-4" /> : null}
          </label>
        )}
      </Ask>
    </section>
  );
}
