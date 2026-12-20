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
  type RefObject,
} from "react";
import type { DefaultValues, FieldValues, UseFormProps, UseFormReturn } from "react-hook-form";
import { FormProvider as HookFormProvider, useForm, useFormState } from "react-hook-form";

import {
  FormGuardProvider,
  useFormGuard,
  useRegisterFormState,
  type DiscardPromptProps,
  type FormGuardHandle,
} from "../form-guard/index.js";
import { AlertDialogContent } from "../overlays/index.js";
import {
  FormDraftCookiesContext,
  useFormDraft,
  type FormDraftCookies,
  type FormDraftHandle,
  type FormDraftOptions,
} from "../form-draft/index.js";

/**
 * What happens to a form's unsaved edits when its page or overlay is left:
 * they are lost (`"lose"`), leaving asks first (`"prompt"`), or they are
 * kept as a draft in `sessionStorage` and filled back in next time
 * (`{ draft: key, omit }`, never asking).
 */
export type FormUnsaved<TInput extends FieldValues> = "lose" | "prompt" | FormDraftOptions<TInput>;

/**
 * A React Hook Form form plus the `id` its {@link Form} element gets, what
 * happens to its unsaved edits, and its draft (`null` unless `unsaved` is
 * a draft).
 */
export interface UseStandardForm<
  TInput extends FieldValues,
  TContext,
  TOutput,
> extends UseFormReturn<TInput, TContext, TOutput> {
  draft: FormDraftHandle | null;
  /** @internal The `<form>` element, which `Form` attaches. */
  formElement: RefObject<HTMLFormElement | null>;
  /** @internal What `Form` calls once a submit ended successful, with the values it sent. */
  formSubmitted: (submitted: TInput) => void;
  /** The `<form>`'s `id`, for a `<button form={form.id}>` outside it. */
  id: string;
  /**
   * Submits the form as its submit button would (validation, `confirm`,
   * the guard), e.g. from a select that saves as it changes. Call it from an
   * event handler; before the `Form` mounted it does nothing.
   */
  requestSubmit: () => void;
  unsaved: "lose" | "prompt" | "draft";
}

/**
 * React Hook Form validated by any Standard Schema (zod, valibot, arktype,
 * Effect Schema's `standardSchemaV1`, …): `TInput` is what the fields hold,
 * `TOutput` what `handleSubmit` gets. `unsaved` says what happens to
 * unsaved edits; a draft lives as long as the calling component, so call
 * it in the component that renders the {@link Form}.
 */
export function useStandardForm<TInput extends FieldValues, TContext, TOutput>(
  props: Omit<UseFormProps<TInput, TContext, TOutput>, "resolver" | "defaultValues"> & {
    defaultValues: DefaultValues<NoInfer<TInput>>;
    schema: StandardSchemaV1<TInput, TOutput>;
    unsaved: FormUnsaved<NoInfer<TInput>>;
  },
): UseStandardForm<TInput, TContext, TOutput> {
  const id = useId();
  const formElement = useRef<HTMLFormElement | null>(null);
  const { schema, unsaved, ...formProps } = props;
  const form = useForm<TInput, TContext, TOutput>({
    ...formProps,
    resolver: standardSchemaResolver<TInput, TContext, TOutput>(schema),
  });
  const isDraft = unsaved !== "lose" && unsaved !== "prompt";
  const draft = useFormDraft(form, isDraft ? unsaved : null);
  const mode = isDraft ? "draft" : unsaved;
  return {
    ...form,
    draft: draft.handle,
    formElement,
    formSubmitted: (submitted) => {
      // A handler that navigated away unmounted the form, whose last
      // pending draft was written then: delete it now.
      draft.submitted();
      // A form that stays on the page counts its later edits as unsaved
      // again: the values it sent become its new defaults, and a field
      // edited while it saved keeps its edit, still unsaved.
      if (mode === "prompt") {
        const now = form.getValues();
        form.reset(submitted);
        form.reset(now, { keepDefaultValues: true });
      }
    },
    id,
    requestSubmit: () => {
      formElement.current?.requestSubmit();
    },
    unsaved: mode,
  };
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
 * `unsaved: "prompt"` has unsaved edits asks first, in an `AlertDialog` saying `guard`. A submit error a form's
 * `handleSubmit` did not handle goes to `onError`, e.g. to show a generic
 * toast and report it. `drafts` keeps drafts in cookies, so a page whose
 * server reads them renders the draft; `null` keeps them in
 * `sessionStorage`.
 */
export function FormProvider(props: {
  children: ReactNode;
  /** Drafts in cookies the server can read; `null` for `sessionStorage` only. */
  drafts: FormDraftCookies | null;
  /** The leave-page prompt's copy. */
  guard: FormGuardMessages;
  /** Called with whatever a `Form`'s `handleSubmit` throws. */
  onError: (cause: unknown) => void;
}) {
  const guard = useFormGuard(null);
  return (
    <SubmitErrorContext value={props.onError}>
      <FormDraftCookiesContext value={props.drafts}>
        <FormGuardProvider
          guard={guard}
          renderDiscardPrompt={(promptProps) => (
            <DiscardDialog {...promptProps} messages={props.guard} />
          )}
        >
          {props.children}
        </FormGuardProvider>
      </FormDraftCookiesContext>
    </SubmitErrorContext>
  );
}

/**
 * An overlay's forms (a dialog, sheet or popover), so closing the overlay
 * asks first while a `Form` inside with `unsaved: "prompt"` has unsaved edits,
 * and is refused while one submits. `guard` is the overlay's own
 * `useFormGuard(...)` handle, whose `rootProps` go on the overlay's root.
 * Scopes nest (a popover inside a sheet): one question answers for the whole
 * stack, asked by the {@link FormProvider}'s prompt.
 */
export function FormGuardScope(props: { children: ReactNode; guard: FormGuardHandle }) {
  if (useContext(SubmitErrorContext) === null) {
    throw new Error("FormGuardScope needs a FormProvider above it");
  }
  return (
    // Never the stack root (the FormProvider is), so its prompt never renders.
    <FormGuardProvider guard={props.guard} renderDiscardPrompt={() => null}>
      {props.children}
    </FormGuardProvider>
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
 * at a time, inside the app's {@link FormProvider}. With
 * `useStandardForm`'s `unsaved: "prompt"`, leaving the page (or closing
 * the {@link FormGuardScope} overlay it is in) with unsaved edits asks first.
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
  handleSubmit: (values: TOutput) => Promise<void>;
}) {
  const onError = useContext(SubmitErrorContext);
  const formState = useFormState({ control: props.form.control });
  // Only a prompting form reports edits; the others never hold a page (a
  // draft form's edits are kept, so they are never lost). Registered here,
  // not in `useStandardForm`: `Form` sits inside the overlay's
  // `FormGuardScope`, the component calling the hook often outside it.
  useRegisterFormState({
    isDirty: props.form.unsaved === "prompt" && formState.isDirty,
    isSubmitSuccessful: formState.isSubmitSuccessful,
    isSubmitting: formState.isSubmitting,
  });
  const {
    draft: _draft,
    formElement,
    formSubmitted,
    id,
    requestSubmit: _requestSubmit,
    unsaved: _unsaved,
    ...rest
  } = props.form;
  // `isSubmitting` only disables the button on the next render. A second
  // submit event before that (a double tap) would send the form twice.
  const submittingRef = useRef(false);
  if (onError === null) {
    throw new Error("Form needs a FormProvider above it");
  }
  return (
    <HookFormProvider {...rest}>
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
          // Whether the handler returned, and whether RHF then counted the
          // submit successful (no error set: a refusal sets one). Followed on
          // the control, which keeps going after a handler that navigated
          // away unmounted the form.
          let handled = false;
          // What was sent, to compare with what is in the fields once it saved.
          let sent: TInput | null = null;
          let successful = false;
          const stopFollowing = rest.subscribe({
            callback: (state) => {
              successful = state.isSubmitSuccessful === true;
            },
            // RHF counts a submit once it ended, with its outcome.
            formState: { submitCount: true },
          });
          const submit = rest.handleSubmit(async (values) => {
            sent = structuredClone(rest.getValues());
            await props.handleSubmit(values);
            handled = true;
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
              stopFollowing();
              if (handled && successful && sent !== null) {
                formSubmitted(sent);
              }
            },
            (error) => {
              submittingRef.current = false;
              stopFollowing();
              onError(error);
            },
          );
        }}
        ref={formElement}
      >
        {props.children}
      </form>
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
