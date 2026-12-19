import { zodResolver } from "@hookform/resolvers/zod";
import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { DefaultValues, FieldValues, UseFormProps, UseFormReturn } from "react-hook-form";
import { FormProvider, useForm, useFormState } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import {
  FormGuardProvider as GuardProvider,
  useRegisterFormState,
  type DiscardPromptProps,
  type FormGuardHandle,
} from "@workspace/ui-patterns/form-guard";
import { m } from "@/paraglide/messages";

export interface UseZodForm<TInput extends FieldValues, TContext, TOutput> extends UseFormReturn<
  TInput,
  TContext,
  TOutput
> {
  id: ReturnType<typeof useId>;
}

export { useFormGuard } from "@workspace/ui-patterns/form-guard";

/** react-hook-form validated by a zod schema (copied from Is Baby Out Yet?'s `Form`). */
export function useZodForm<TInput extends FieldValues, TContext, TOutput>(
  props: Omit<UseFormProps<TInput, TContext, TOutput>, "resolver" | "defaultValues"> & {
    defaultValues: DefaultValues<NoInfer<TInput>>;
    schema: z.ZodType<TOutput, TInput>;
  },
): UseZodForm<TInput, TContext, TOutput> {
  const id = useId();
  const form = useForm<TInput, TContext, TOutput>({
    ...props,
    resolver: zodResolver<TInput, TContext, TOutput>(props.schema),
  });

  return {
    ...form,
    id,
  };
}

/**
 * Wrap a page's forms so leaving with unsaved edits asks first (the admin
 * course editor). The auth forms don't need one.
 */
export function FormGuardProvider(props: { children: ReactNode; guard: FormGuardHandle }) {
  return (
    <GuardProvider
      guard={props.guard}
      renderDiscardPrompt={(promptProps) => <FormDiscardDialog {...promptProps} />}
    >
      {props.children}
    </GuardProvider>
  );
}

/** Localized discard prompt; the guard mounts it once at the stack root. */
function FormDiscardDialog(props: DiscardPromptProps) {
  const discardingRef = useRef(false);
  return (
    <AlertDialog
      onOpenChange={(nextOpen) => {
        if (nextOpen || discardingRef.current) {
          return;
        }
        props.onOpenChange(false);
      }}
      open={props.open}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_discard_title()}</AlertDialogTitle>
          <AlertDialogDescription>{m.admin_discard_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.admin_discard_keep_editing()}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              discardingRef.current = true;
              props.onDiscard();
            }}
            variant="destructive"
          >
            {m.admin_discard_confirm()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * A form whose submit runs `handleSubmit` with the parsed values, one submit
 * at a time. A thrown error shows as a toast, so flows throw a message a
 * person can read. It registers its state with the nearest
 * `@workspace/ui-patterns/form-guard` provider, if any (none of the full-page auth forms
 * needs one).
 *
 * `confirm`, unless `null`, runs once the values are valid and before anything
 * submits; "no" (`false`) submits nothing and leaves the form as it was,
 * still guarded. Invalid values skip it and submit as usual, so the errors show.
 */
export const Form = <TInput extends FieldValues, TContext, TOutput>(props: {
  children: ReactNode;
  /** Asked before a valid submit, e.g. "are you sure?"; `null` submits straight away. */
  confirm: (() => Promise<boolean>) | null;
  form: UseZodForm<TInput, TContext, TOutput>;
  handleSubmit: (values: TOutput) => Promise<void>;
}) => {
  const formState = useFormState({ control: props.form.control });
  useRegisterFormState({
    isDirty: formState.isDirty,
    isSubmitSuccessful: formState.isSubmitSuccessful,
    isSubmitting: formState.isSubmitting,
  });
  const { id, ...rest } = props.form;
  // `isSubmitting` only disables the button on the next render. A second
  // submit event before that (a double tap) would send the form twice.
  const submittingRef = useRef(false);
  return (
    <FormProvider {...rest}>
      <form
        id={id}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (submittingRef.current) {
            return;
          }
          submittingRef.current = true;
          // Errors propagate through RHF's handleSubmit so `isSubmitSuccessful`
          // reflects the real outcome; the outer catch only reports them.
          const submit = rest.handleSubmit(async (values) => {
            await props.handleSubmit(values);
          });
          const { confirm } = props;
          // `trigger()` drops a failed save's server error; keep it until a
          // submit replaces it, so "no" leaves the form as it was.
          const serverError = rest.formState.errors.root;
          // Asked outside RHF's submit: while it is open, and after "no", the
          // form is neither submitting nor submitted, so the guard keeps
          // protecting the edits. Invalid values go to `submit`, which shows them.
          const submitted = confirm
            ? rest.trigger().then(async (valid) => {
                if (serverError) {
                  rest.setError("root", { message: serverError.message });
                }
                if (valid && !(await confirm())) {
                  return;
                }
                await submit(event);
              })
            : submit(event);
          return submitted
            .catch((error) => {
              toast.error(error instanceof Error ? error.message : m.auth_form_submit_failed());
            })
            .finally(() => {
              submittingRef.current = false;
            });
        }}
      >
        {props.children}
      </form>
    </FormProvider>
  );
};

/**
 * Submit button for the nearest {@link Form}: disabled, busy and showing a
 * spinner while the form submits.
 */
export function SubmitButton(props: Omit<ComponentProps<typeof Button>, "type">) {
  const { isSubmitting } = useFormState();
  const { children, disabled, ...buttonProps } = props;
  return (
    <Button
      {...buttonProps}
      aria-busy={isSubmitting}
      disabled={isSubmitting || Boolean(disabled)}
      type="submit"
    >
      {isSubmitting ? <Spinner className="size-4" /> : null}
      {children}
    </Button>
  );
}
