import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { useId, type ComponentProps, type ReactNode } from "react";
import type { DefaultValues, FieldValues, UseFormProps, UseFormReturn } from "react-hook-form";
import { FormProvider, useForm, useFormState } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { useRegisterFormState } from "@workspace/form-guard";
import { m } from "@/paraglide/messages";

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
 * A form whose submit runs `handleSubmit` with the parsed values. A thrown
 * error shows as a toast, so flows throw a message the coach can read. It
 * registers its state with the nearest `@workspace/form-guard` provider, if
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
