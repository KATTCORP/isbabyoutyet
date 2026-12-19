import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { DefaultValues, FieldValues, UseFormProps, UseFormReturn } from "react-hook-form";
import { FormProvider, useForm, useFormState } from "react-hook-form";

import {
  FormGuardProvider as GuardProvider,
  useRegisterFormState,
  type DiscardPromptProps,
  type FormGuardHandle,
} from "../form-guard/index.js";

/** A React Hook Form form plus the `id` its {@link Form} element gets. */
export interface UseStandardForm<
  TInput extends FieldValues,
  TContext,
  TOutput,
> extends UseFormReturn<TInput, TContext, TOutput> {
  id: string;
}

/**
 * React Hook Form validated by any Standard Schema (zod, valibot, arktype,
 * Effect Schema's `standardSchemaV1`, …): `TInput` is what the fields hold,
 * `TOutput` what `handleSubmit` gets.
 */
export function useStandardForm<TInput extends FieldValues, TContext, TOutput>(
  props: Omit<UseFormProps<TInput, TContext, TOutput>, "resolver" | "defaultValues"> & {
    defaultValues: DefaultValues<NoInfer<TInput>>;
    schema: StandardSchemaV1<TInput, TOutput>;
  },
): UseStandardForm<TInput, TContext, TOutput> {
  const id = useId();
  const { schema, ...formProps } = props;
  const form = useForm<TInput, TContext, TOutput>({
    ...formProps,
    resolver: standardSchemaResolver<TInput, TContext, TOutput>(schema),
  });
  return { ...form, id };
}

/** The discard prompt's copy, in the app's language. */
export interface DiscardMessages {
  description: string;
  discard: string;
  keepEditing: string;
  title: string;
}

/**
 * Wrap an overlay's or a page's forms so leaving with unsaved edits asks
 * first. The outermost provider shows the discard prompt, an `AlertDialog`
 * saying `messages`.
 */
export function FormGuardProvider(props: {
  children: ReactNode;
  guard: FormGuardHandle;
  messages: DiscardMessages;
}) {
  return (
    <GuardProvider
      guard={props.guard}
      renderDiscardPrompt={(promptProps) => (
        <DiscardDialog {...promptProps} messages={props.messages} />
      )}
    >
      {props.children}
    </GuardProvider>
  );
}

/** The discard prompt; the guard mounts it once at the stack root. */
function DiscardDialog(props: DiscardPromptProps & { messages: DiscardMessages }) {
  // The dialog closing after "Discard" is not "keep editing".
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
          <AlertDialogTitle>{props.messages.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.messages.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{props.messages.keepEditing}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              discardingRef.current = true;
              props.onDiscard();
            }}
            variant="destructive"
          >
            {props.messages.discard}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * A form whose submit runs `handleSubmit` with the parsed values, one submit
 * at a time. It registers its state with the nearest form-guard provider, if
 * any.
 *
 * `handleSubmit` handles the problems it expects itself (a toast, a field or
 * root error). Anything else it throws is not caught: the submit fails
 * (`isSubmitSuccessful` stays false, so the guard re-arms) and the error
 * surfaces as an unhandled promise rejection, which Sentry reports.
 *
 * `confirm`, unless `null`, runs once the values are valid and before anything
 * submits; "no" (`false`) submits nothing and leaves the form as it was,
 * still guarded. Invalid values skip it and submit as usual, so the errors show.
 */
export function Form<TInput extends FieldValues, TContext, TOutput>(props: {
  children: ReactNode;
  /** Asked before a valid submit, e.g. "are you sure?"; `null` submits straight away. */
  confirm: (() => Promise<boolean>) | null;
  form: UseStandardForm<TInput, TContext, TOutput>;
  handleSubmit: (values: TOutput) => Promise<void>;
}) {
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
        // A submit before hydration posts natively instead of a GET that
        // would put the fields (a password) in the address bar and history.
        method="post"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (submittingRef.current) {
            return;
          }
          submittingRef.current = true;
          // RHF's handleSubmit rethrows what `props.handleSubmit` throws,
          // after marking the submit unsuccessful.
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
          // Not caught: an unexpected error stays an unhandled rejection.
          void submitted.finally(() => {
            submittingRef.current = false;
          });
        }}
      >
        {props.children}
      </form>
    </FormProvider>
  );
}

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
