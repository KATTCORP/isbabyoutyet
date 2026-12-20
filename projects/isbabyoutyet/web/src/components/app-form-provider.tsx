import { captureError } from "@workspace/sentry/browser";
import { FormProvider, type FormDraftCookies } from "@workspace/ui-patterns/form";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { useI18n } from "@/lib/i18n";
import { UserFacingError } from "@/lib/user-facing-error";

/**
 * Every form's setup, at the app's root: leaving a page, or closing an
 * overlay, with unsaved edits in a form with `unsaved: "prompt"` asks first,
 * and a submit error a form did not expect (a lost connection, a bug) shows
 * a generic toast and goes to Sentry. A `UserFacingError` (a refused
 * sign-in, a denied notification permission, an expired session) shows its
 * own message instead, from whichever form it reaches.
 */
export function AppFormProvider(props: {
  children: ReactNode;
  /** `formDraftCookies` (`lib/form-drafts.ts`); tests pass the browser's side. */
  drafts: FormDraftCookies;
}) {
  const { t } = useI18n();
  return (
    <FormProvider
      drafts={props.drafts}
      guard={{
        description: t("If you close now, your edits will be lost."),
        discard: t("Discard"),
        keepEditing: t("Keep editing"),
        title: t("Discard unsaved changes?"),
      }}
      onError={(error) => {
        // Written for the person (a refused sign-in, an expired session): say it.
        if (error instanceof UserFacingError) {
          toast.error(error.message);
          return;
        }
        toast.error(t("Failed to submit form"));
        captureError(error);
        // oxlint-disable-next-line no-console -- the stack, in dev where Sentry is off
        console.error(error);
      }}
    >
      {props.children}
    </FormProvider>
  );
}
