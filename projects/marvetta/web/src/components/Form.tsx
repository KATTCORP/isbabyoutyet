import { zodResolver } from "@hookform/resolvers/zod";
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
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "cn";
import { useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { DefaultValues, FieldValues, UseFormProps, UseFormReturn } from "react-hook-form";
import { FormProvider, useForm, useFormState } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import {
  FormGuardProvider as GuardProvider,
  useRegisterFormState,
  type DiscardPromptProps,
  type FormGuardHandle,
} from "@workspace/ui-patterns/form-guard";
import { m } from "@/paraglide/messages";

export { useFormGuard, type FormGuardHandle } from "@workspace/ui-patterns/form-guard";

export interface UseZodForm<TInput extends FieldValues, TContext, TOutput> extends UseFormReturn<
  TInput,
  TContext,
  TOutput
> {
  id: ReturnType<typeof useId>;
}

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
 * Wrap an overlay's forms so they register submits and unsaved edits with
 * its guard; the outermost provider shows the discard prompt.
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

/** The discard prompt; the guard mounts it once at the stack root. */
function FormDiscardDialog(props: DiscardPromptProps) {
  const discarding = useRef(false);
  return (
    <AlertDialog
      onOpenChange={(nextOpen) => {
        if (nextOpen || discarding.current) {
          return;
        }
        props.onOpenChange(false);
      }}
      open={props.open}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.discard_title()}</AlertDialogTitle>
          <AlertDialogDescription>{m.discard_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.discard_keep_editing()}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              discarding.current = true;
              props.onDiscard();
            }}
            variant="destructive"
          >
            {m.discard_confirm()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * A form whose submit runs `handleSubmit` with the parsed values. A thrown
 * error shows as a toast, so flows throw a message the coach can read. It
 * registers its state with the nearest `@workspace/ui-patterns/form-guard` provider, if
 * any (none of the full-page auth forms needs one).
 */
export const Form = <TInput extends FieldValues, TContext, TOutput>(props: {
  children: ReactNode;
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
  return (
    <FormProvider {...rest}>
      <form
        id={id}
        // A submit before hydration posts natively instead of a GET that
        // would put the fields (a password) in the address bar and history.
        method="post"
        noValidate
        onSubmit={(event) => {
          // Errors propagate through RHF's handleSubmit so `isSubmitSuccessful`
          // reflects the real outcome; the outer catch only reports them.
          return rest
            .handleSubmit(async (values) => {
              await props.handleSubmit(values);
            })(event)
            .catch((error) => {
              toast.error(error instanceof Error ? error.message : m.form_submit_failed());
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

/**
 * {@link SubmitButton} for a studio's own pages: a plain button styled by
 * the studio theme's `site-button` (its radius, case, weight and shadow)
 * instead of the app's button, so the booking step matches the page.
 * `danger` is the theme's button in red, for cancelling.
 */
export function SiteSubmitButton(props: {
  children: ReactNode;
  className: string;
  tone: "accent" | "danger";
}) {
  const { isSubmitting } = useFormState();
  return (
    <button
      aria-busy={isSubmitting}
      className={cn(
        "site-button",
        props.tone === "danger" && "site-button-danger",
        props.className,
      )}
      disabled={isSubmitting}
      type="submit"
    >
      {isSubmitting ? <Spinner className="size-4" /> : null}
      {props.children}
    </button>
  );
}
