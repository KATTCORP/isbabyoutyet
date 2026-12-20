import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import type { StandardSchemaV1 } from "@standard-schema/spec";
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
import {
  createContext,
  useContext,
  useId,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import type { DefaultValues, FieldValues, UseFormProps, UseFormReturn } from "react-hook-form";
import { FormProvider as HookFormProvider, useForm, useFormState } from "react-hook-form";

import {
  FormGuardProvider,
  useFormGuard,
  useRegisterFormState,
  type DiscardPromptProps,
} from "../form-guard/index.js";
import { AlertDialogContent } from "../overlays/index.js";
import {
  FormDraftContext,
  useFormDraftStorage,
  type FormDraftState,
  type FormGuard,
} from "./draft.js";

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

/** The leave-page prompt's copy, in the app's language. */
export interface FormGuardMessages {
  description: string;
  discard: string;
  keepEditing: string;
  title: string;
}

/** What `Form` calls with a submit error its `handleSubmit` did not handle. */
const SubmitErrorContext = createContext<((cause: unknown) => void) | null>(null);

/**
 * The app's forms, set up once at its root. Leaving a page (in-app
 * navigation, a reload, closing the tab) while a `Form` with
 * `guard="prompt"` has unsaved edits asks first, in an `AlertDialog` saying `guard`. A submit error a form's
 * `handleSubmit` did not handle goes to `onError`, e.g. to show a generic
 * toast and report it.
 */
export function FormProvider(props: {
  children: ReactNode;
  /** The leave-page prompt's copy. */
  guard: FormGuardMessages;
  /** Called with whatever a `Form`'s `handleSubmit` throws. */
  onError: (cause: unknown) => void;
}) {
  const guard = useFormGuard(null);
  return (
    <SubmitErrorContext value={props.onError}>
      <FormGuardProvider
        guard={guard}
        renderDiscardPrompt={(promptProps) => (
          <DiscardDialog {...promptProps} messages={props.guard} />
        )}
      >
        {props.children}
      </FormGuardProvider>
    </SubmitErrorContext>
  );
}

/** The leave-page prompt; the guard mounts it once at the stack root. */
function DiscardDialog(props: DiscardPromptProps & { messages: FormGuardMessages }) {
  return (
    <AlertDialog
      onOpenChange={(nextOpen) => {
        // A close event while the prompt is already closed (after "Discard",
        // during the exit animation) is not "keep editing". Read from props,
        // not a flag: the dialog stays mounted across pages and openings.
        if (nextOpen || !props.open) {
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
          <AlertDialogAction onClick={props.onDiscard} variant="destructive">
            {props.messages.discard}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * A form whose submit runs `handleSubmit` with the parsed values, one submit
 * at a time, inside the app's {@link FormProvider}. `guard` says what
 * happens to unsaved edits: nothing (`"off"`), leaving the page asks first
 * (`"prompt"`), or they are kept as a draft in `sessionStorage` and filled
 * back in next time (`{ draft, omit }`, never asking; see `useFormDraft`).
 *
 * `handleSubmit` handles the problems it expects itself (a toast, a field or
 * root error). Anything else it throws fails the submit
 * (`isSubmitSuccessful` stays false, so the guard keeps the edits) and goes
 * to the provider's `onError`.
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
  /** `"prompt"`: ask before leaving with unsaved edits; `{ draft, omit }`: keep them; `"off"`: neither. */
  guard: FormGuard<TInput>;
  handleSubmit: (values: TOutput) => Promise<void>;
}) {
  const onError = useContext(SubmitErrorContext);
  const formState = useFormState({ control: props.form.control });
  // Only a prompting form reports edits; the others never hold a page.
  useRegisterFormState({
    isDirty: props.guard === "prompt" && formState.isDirty,
    isSubmitSuccessful: formState.isSubmitSuccessful,
    isSubmitting: formState.isSubmitting,
  });
  const draft = useFormDraftStorage({
    draft: props.guard === "off" || props.guard === "prompt" ? null : props.guard,
    form: props.form,
  });
  const draftState: FormDraftState = { clear: draft.clear, restored: draft.restored };
  const { id, ...rest } = props.form;
  // `isSubmitting` only disables the button on the next render. A second
  // submit event before that (a double tap) would send the form twice.
  const submittingRef = useRef(false);
  if (onError === null) {
    throw new Error("Form needs a FormProvider above it");
  }
  return (
    <HookFormProvider {...rest}>
      <FormDraftContext value={draftState}>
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
            // after marking the submit unsuccessful; caught below.
            const submit = rest.handleSubmit(async (values) => {
              await props.handleSubmit(values);
              // Saved, unless the handler set an error (a refused save).
              if (Object.keys(rest.formState.errors).length === 0) {
                draft.submitted();
              }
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
            void submitted.then(
              () => {
                submittingRef.current = false;
              },
              (error) => {
                submittingRef.current = false;
                onError(error);
              },
            );
          }}
        >
          {props.children}
        </form>
      </FormDraftContext>
    </HookFormProvider>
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
