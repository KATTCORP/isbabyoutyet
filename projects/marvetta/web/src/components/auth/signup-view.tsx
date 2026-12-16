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
import type { NewCoachAccount } from "@/lib/auth-client";
import { m } from "@/paraglide/messages";

/** Better Auth's default minimum, enforced again on the server. */
export const MIN_PASSWORD_LENGTH = 8;

function signupSchema() {
  return z.object({
    email: z.string().trim().check(z.email(m.validation_email_invalid())),
    inviteCode: z.string().trim().min(1, m.validation_invite_code_required()),
    name: z.string().trim().min(1, m.validation_name_required()),
    password: z.string().min(MIN_PASSWORD_LENGTH, m.validation_password_too_short()),
  });
}

/**
 * The invite-only coach sign-up form. The invite code is only checked on the
 * server; this form just makes sure there is one.
 */
export function SignupView(props: { onSignUp: (values: NewCoachAccount) => Promise<void> }) {
  const form = useZodForm({
    defaultValues: { email: "", inviteCode: "", name: "", password: "" },
    schema: signupSchema(),
  });

  return (
    <AuthShell description={m.signup_description()} title={m.signup_title()}>
      <Form form={form} handleSubmit={props.onSignUp}>
        <div className="space-y-5">
          <FormField
            control={form.control}
            name="name"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.name_label()}</FormLabel>
                <FormControl>
                  <Input autoComplete="name" placeholder={m.name_placeholder()} {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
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
                <FormLabel>{m.password_label()}</FormLabel>
                <FormControl>
                  <Input autoComplete="new-password" type="password" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="inviteCode"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.invite_code_label()}</FormLabel>
                <FormControl>
                  <Input autoComplete="off" spellCheck={false} {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <SubmitButton className="w-full" size="lg">
            {m.sign_up_button()}
          </SubmitButton>
        </div>
      </Form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {m.have_account_prompt()}{" "}
        <Link className={authLinkClassName} to="/auth/login">
          {m.sign_in_link()}
        </Link>
      </p>
    </AuthShell>
  );
}
