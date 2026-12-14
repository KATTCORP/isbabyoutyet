import { Link } from "@tanstack/react-router";
import { z } from "zod";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";

import { AuthShell, authLinkClassName } from "@/components/auth/auth-shell";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { m } from "@/paraglide/messages";

function loginSchema() {
  return z.object({
    email: z.string().trim().check(z.email(m.auth_validation_email_invalid())),
    password: z.string().min(1, m.auth_validation_password_required()),
  });
}

export type Credentials = { email: string; password: string };

/**
 * The login form. Takes the sign-in flow as a prop so tests render it
 * without an auth client. It doesn't link to sign-up: accounts are only for
 * admins for now.
 */
export function LoginView(props: { onSignIn: (values: Credentials) => Promise<void> }) {
  const form = useZodForm({
    defaultValues: { email: "", password: "" },
    schema: loginSchema(),
  });

  return (
    <AuthShell description={m.auth_login_description()} title={m.auth_login_title()}>
      <Form form={form} handleSubmit={props.onSignIn}>
        <div className="space-y-5">
          <FormField
            control={form.control}
            name="email"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.auth_email_label()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="email"
                    placeholder={m.auth_email_placeholder()}
                    type="email"
                    {...field.field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={(field) => (
              <FormItem>
                <div className="flex items-center justify-between gap-3">
                  <FormLabel>{m.auth_password_label()}</FormLabel>
                  <Link className={`text-xs ${authLinkClassName}`} to="/auth/forgot-password">
                    {m.auth_forgot_password_link()}
                  </Link>
                </div>
                <FormControl>
                  <Input autoComplete="current-password" type="password" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <SubmitButton className="w-full" size="lg">
            {m.auth_sign_in_button()}
          </SubmitButton>
        </div>
      </Form>
    </AuthShell>
  );
}
