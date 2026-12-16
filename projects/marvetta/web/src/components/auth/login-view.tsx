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
import { DemoAccountPicker } from "@/components/auth/demo-account-picker";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { m } from "@/paraglide/messages";

function loginSchema() {
  return z.object({
    email: z.string().trim().check(z.email(m.validation_email_invalid())),
    password: z.string().min(1, m.validation_password_required()),
  });
}

export type Credentials = { email: string; password: string };

/**
 * The coach login form. Takes the sign-in flow as a prop so tests render it
 * without an auth client. With `demoLogin` (dev and previews) it starts with
 * a dropdown of the seeded test coaches that signs in as the one picked.
 */
export function LoginView(props: {
  demoLogin: boolean;
  onSignIn: (values: Credentials) => Promise<void>;
}) {
  const form = useZodForm({
    defaultValues: { email: "", password: "" },
    schema: loginSchema(),
  });

  return (
    <AuthShell description={m.login_description()} title={m.login_title()}>
      <Form form={form} handleSubmit={props.onSignIn}>
        <div className="space-y-5">
          {props.demoLogin ? (
            <DemoAccountPicker
              onPick={(coach) => {
                form.setValue("email", coach.email);
                form.setValue("password", coach.password);
              }}
            />
          ) : null}
          <FormField
            control={form.control}
            name="email"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.email_label()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="email"
                    placeholder={m.email_placeholder()}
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
                  <FormLabel>{m.password_label()}</FormLabel>
                  <Link className={`text-xs ${authLinkClassName}`} to="/auth/forgot-password">
                    {m.forgot_password_link()}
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
            {m.sign_in_button()}
          </SubmitButton>
        </div>
      </Form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {m.have_invite_prompt()}{" "}
        <Link className={authLinkClassName} to="/auth/signup">
          {m.create_account_link()}
        </Link>
      </p>
    </AuthShell>
  );
}
