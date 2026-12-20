import type { Icon } from "@phosphor-icons/react";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import type { ComponentProps } from "react";
import type { Control, FieldValues } from "react-hook-form";
import { useFormContext, useFormState } from "react-hook-form";
import { isString } from "@workspace/runtime/guards";

/*
 * Is Baby Out Yet?'s buttons for a `Form` from `@workspace/ui-patterns/form`:
 * a submit button whose icon turns into a spinner while the form submits, and
 * a cancel button disabled meanwhile.
 */

/** Phosphor icon component, or a single glyph/emoji (e.g. `"🍼"`). */
type SubmitIcon = Icon | string;

type SubmitTargetForm<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  id: string;
};

type CancelTargetForm<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
};

/**
 * Cancel control disabled while its form submits. Compose into the overlay's
 * close primitive: `<PopoverClose render={<FormCancelButton form="context" … />}>`.
 *
 * Uses {@link useFormState} so React Compiler still re-renders on `isSubmitting`.
 */
export function FormCancelButton<TFieldValues extends FieldValues>(
  props: Omit<ComponentProps<typeof Button>, "type" | "form"> & {
    /** Form whose submit disables this button, or `"context"` for the nearest `Form`. */
    form: CancelTargetForm<TFieldValues> | "context";
  },
) {
  const { isSubmitting } = useFormState<TFieldValues>(
    props.form === "context" ? {} : { control: props.form.control },
  );
  const { disabled, form: _form, variant, ...buttonProps } = props;
  return (
    <Button
      {...buttonProps}
      disabled={isSubmitting || Boolean(disabled)}
      type="button"
      variant={variant ?? "outline"}
    />
  );
}

/**
 * Submit control wired to the nearest `Form` context (or an explicit `form`).
 * Keeps the label; swaps `IconComponent` for a spinner while submitting.
 *
 * Uses {@link useFormState} so React Compiler still re-renders on `isSubmitting`
 * (reading `form.formState.isSubmitting` via the Proxy is not a reliable subscription).
 *
 * @see https://github.com/trpc/examples-kitchen-sink/blob/main/src/feature/react-hook-form/Form.tsx
 */
export function SubmitButton<TFieldValues extends FieldValues>(
  props: Omit<ComponentProps<typeof Button>, "type" | "form"> & {
    /**
     * Form to submit, or `"context"` to use the nearest `Form` provider.
     * A concrete form sets the HTML `form` attribute to that form's id (useful outside the `<form>`).
     */
    form: SubmitTargetForm<TFieldValues> | "context";
    /**
     * Idle icon (Phosphor component or one glyph/emoji); replaced by a spinner while
     * submitting. Pass `null` for label-only actions (e.g. theme swatches, dialog confirms).
     */
    IconComponent: SubmitIcon | null;
    /** Whether the icon/spinner sits before (`start`) or after (`end`) the label. */
    iconPosition: "start" | "end";
  },
) {
  const context = useFormContext();
  const form = props.form === "context" ? context : props.form;
  if (!form) {
    throw new Error("SubmitButton must be used within a Form or have a form prop");
  }
  // Subscribe through the hook — do not read `form.formState.isSubmitting` directly
  // (RHF Proxy + React Compiler often skips re-renders).
  const { isSubmitting } = useFormState<TFieldValues>(
    props.form === "context" ? {} : { control: props.form.control },
  );

  const { children, disabled, form: formProp, IconComponent, iconPosition, ...buttonProps } = props;

  const showIcon = IconComponent != null || isSubmitting;
  const icon = showIcon ? (
    <span aria-hidden="true" className="relative inline-grid size-4 shrink-0 place-items-center">
      {isSubmitting ? (
        <span className="submit-icon-swap-in inline-grid place-items-center">
          <Spinner className="size-4" />
        </span>
      ) : isString(IconComponent) ? (
        <span className="text-base leading-none">{IconComponent}</span>
      ) : IconComponent == null ? null : (
        <IconComponent className="size-4" />
      )}
    </span>
  ) : null;

  return (
    <Button
      {...buttonProps}
      aria-busy={isSubmitting}
      disabled={isSubmitting || Boolean(disabled)}
      form={formProp === "context" ? undefined : formProp.id}
      type="submit"
    >
      {iconPosition === "start" ? icon : null}
      {children}
      {iconPosition === "end" ? icon : null}
    </Button>
  );
}
