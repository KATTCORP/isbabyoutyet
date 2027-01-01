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
import { Spinner } from "@workspace/ui/components/spinner";
import { useTransition } from "react";
import type { ReactElement } from "react";

import { m } from "@/paraglide/messages";

/**
 * Delete a course after a confirmation. The dialog stays open, busy, until
 * the delete settles. `onDelete` owns what happens next
 * (navigating away, or showing why it failed). `trigger` is the button that
 * asks. A draft was not on the site, so the question doesn't say it leaves it.
 *
 * @internal Exported for tests.
 */
export function DeleteCourseButton(props: {
  draft: boolean;
  onDelete: () => Promise<void>;
  title: string;
  trigger: ReactElement;
}) {
  const [deleting, startDelete] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={props.trigger} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_delete_title({ title: props.title })}</AlertDialogTitle>
          <AlertDialogDescription>
            {props.draft ? m.admin_delete_draft_description() : m.admin_delete_description()}
          </AlertDialogDescription>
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
