import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { useTransition } from "react";

import { m } from "@/paraglide/messages";

/**
 * Delete a course after a confirmation. The dialog stays open, busy, until
 * the delete settles. `onDelete` owns what happens next
 * (navigating away, or showing why it failed).
 *
 * @internal Exported for tests.
 */
export function DeleteCourseButton(props: { onDelete: () => Promise<void>; title: string }) {
  const [deleting, startDelete] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button type="button" variant="destructive" />}>
        {m.admin_delete_course()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_delete_title({ title: props.title })}</AlertDialogTitle>
          <AlertDialogDescription>{m.admin_delete_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.admin_delete_keep()}</AlertDialogCancel>
          <AlertDialogAction
            aria-busy={deleting}
            disabled={deleting}
            onClick={() => {
              startDelete(async () => {
                await props.onDelete();
              });
            }}
            variant="destructive"
          >
            {deleting ? <Spinner className="size-4" /> : null}
            {m.admin_delete_confirm()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
