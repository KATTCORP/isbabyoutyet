import { captureError } from "@workspace/sentry/browser";
import { FormProvider } from "@workspace/ui-patterns/form";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { m } from "@/paraglide/messages";

/**
 * Every form's setup, at the app's root: leaving a page with unsaved edits
 * in a form with `unsaved: "prompt"` (one that edits saved data, or sits in
 * a dialog) asks first, and a submit error a form did not expect (a lost connection, a
 * bug) shows a generic toast and goes to Sentry. Forms handle the errors
 * they expect themselves (an `AuthError`, a refused booking).
 */
export function AppFormProvider(props: { children: ReactNode }) {
  return (
    <FormProvider
      guard={{
        description: m.form_discard_description(),
        discard: m.form_discard_confirm(),
        keepEditing: m.form_discard_keep_editing(),
        title: m.form_discard_title(),
      }}
      onError={(error) => {
        toast.error(m.form_submit_failed());
        captureError(error);
        // oxlint-disable-next-line no-console -- the stack, in dev where Sentry is off
        console.error(error);
      }}
    >
      {props.children}
    </FormProvider>
  );
}
