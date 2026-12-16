import { Link } from "@tanstack/react-router";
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
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { m } from "@/paraglide/messages";

function resetPasswordSchema() {
  return z
    .object({
      confirmPassword: z.string(),
      password: z.string().min(MIN_PASSWORD_LENGTH, m.validation_password_too_short()),
    })
    .refine((values) => values.password === values.confirmPassword, {
      message: m.validation_passwords_do_not_match(),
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
  const form = useZodForm({
    defaultValues: { confirmPassword: "", password: "" },
    schema: resetPasswordSchema(),
  });

  return (
    <AuthShell
      description={props.onResetPassword ? m.reset_description() : m.reset_link_invalid()}
      title={m.reset_title()}
    >
      {props.onResetPassword ? (
        <Form form={form} handleSubmit={props.onResetPassword}>
          <div className="space-y-5">
            <FormField
              control={form.control}
              name="password"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.new_password_label()}</FormLabel>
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
                  <FormLabel>{m.confirm_password_label()}</FormLabel>
                  <FormControl>
                    <Input autoComplete="new-password" type="password" {...field.field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <SubmitButton className="w-full" size="lg">
              {m.update_password_button()}
            </SubmitButton>
          </div>
        </Form>
      ) : (
        <Link
          className={buttonVariants({ className: "w-full", variant: "outline" })}
          to="/auth/forgot-password"
        >
          {m.request_another_link()}
        </Link>
      )}
    </AuthShell>
  );
}
