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
import { DEMO_ADMIN } from "@strongbysofie/backend/src/seedCredentials";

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
 * admins for now. With a `demoPassword` (from `hasDemoLogin`: local and
 * previews, never production; `null` elsewhere) it starts filled in with the
 * demo admin and says so.
 */
export function LoginView(props: {
  demoPassword: string | null;
  onSignIn: (values: Credentials) => Promise<void>;
}) {
  const form = useZodForm({
    defaultValues:
      props.demoPassword === null
        ? { email: "", password: "" }
        : { email: DEMO_ADMIN.email, password: props.demoPassword },
    schema: loginSchema(),
  });

  return (
    <AuthShell description={m.auth_login_description()} title={m.auth_login_title()}>
      {props.demoPassword === null ? null : (
        <p className="mb-5 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
          {m.auth_demo_login_hint({ email: DEMO_ADMIN.email })}
        </p>
      )}
      <Form confirm={null} form={form} handleSubmit={props.onSignIn}>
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
              // The reset link sits beside the label but comes after the field
              // in the markup, so Tab goes from email to password, not to the link.
              <FormItem className="grid grid-cols-[1fr_auto] items-center gap-x-3">
                <FormLabel>{m.auth_password_label()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="current-password"
                    className="col-span-2 row-start-2"
                    type="password"
                    {...field.field}
                  />
                </FormControl>
                <Link
                  className={`col-start-2 row-start-1 text-xs ${authLinkClassName}`}
                  to="/auth/forgot-password"
                >
                  {m.auth_forgot_password_link()}
                </Link>
                <FormMessage className="col-span-2 row-start-3" />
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
