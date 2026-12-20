import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";
import { buttonVariants } from "@workspace/ui/components/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";

import { MIN_PASSWORD_LENGTH } from "@/components/auth/signup-view";
import { AuthShell } from "@/components/auth/auth-shell";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { AuthError } from "@/lib/auth-error";
import { m } from "@/paraglide/messages";

function resetPasswordSchema() {
  return z
    .object({
      confirmPassword: z.string(),
      password: z.string().min(MIN_PASSWORD_LENGTH, m.auth_validation_password_too_short()),
    })
    .refine((values) => values.password === values.confirmPassword, {
      message: m.auth_validation_passwords_do_not_match(),
      path: ["confirmPassword"],
    });
}

/**
 * Reset-password form for the link in the reset email. `onResetPassword` is
 * `null` when the link carries no token or Better Auth marked it invalid.
 */
export function ResetPasswordView(props: {
  onResetPassword: ((values: { password: string }) => Promise<void>) | null;
}) {
  const form = useStandardForm({
    defaultValues: { confirmPassword: "", password: "" },
    schema: resetPasswordSchema(),
  });
  const { onResetPassword } = props;

  return (
    <AuthShell
      description={onResetPassword ? m.auth_reset_description() : m.auth_reset_link_invalid()}
      title={m.auth_reset_title()}
    >
      {onResetPassword ? (
        <Form
          confirm={null}
          form={form}
          guard={false}
          handleSubmit={async (values) => {
            // A refusal (an expired link, …) says why; anything else goes to `AppFormProvider`.
            await onResetPassword(values).catch((error) => {
              if (!(error instanceof AuthError)) {
                throw error;
              }
              toast.error(error.message);
            });
          }}
        >
          <div className="space-y-5">
            <FormField
              control={form.control}
              name="password"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.auth_new_password_label()}</FormLabel>
                  <FormControl>
                    <Input autoComplete="new-password" type="password" {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.auth_confirm_password_label()}</FormLabel>
                  <FormControl>
                    <Input autoComplete="new-password" type="password" {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <SubmitButton className="w-full" size="lg">
              {m.auth_update_password_button()}
            </SubmitButton>
          </div>
        </Form>
      ) : (
        <Link
          className={buttonVariants({ className: "w-full", variant: "outline" })}
          to="/auth/forgot-password"
        >
          {m.auth_request_another_link()}
        </Link>
      )}
    </AuthShell>
  );
}
