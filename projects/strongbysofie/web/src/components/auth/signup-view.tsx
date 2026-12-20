import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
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
import { DraftNote } from "@/components/draft-note";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import type { NewAccount } from "@/lib/auth-client";
import { AuthError } from "@/lib/auth-error";
import { m } from "@/paraglide/messages";

/** Better Auth's default minimum, enforced again on the server. */
export const MIN_PASSWORD_LENGTH = 8;

function signupSchema() {
  return z.object({
    email: z.string().trim().check(z.email(m.auth_validation_email_invalid())),
    name: z.string().trim().min(1, m.auth_validation_name_required()),
    password: z.string().min(MIN_PASSWORD_LENGTH, m.auth_validation_password_too_short()),
  });
}

/**
 * The sign-up form. Nothing public links here yet: participants may get
 * accounts later, and admins are made by hand (backend README).
 */
export function SignupView(props: { onSignUp: (values: NewAccount) => Promise<void> }) {
  const form = useStandardForm({
    defaultValues: { email: "", name: "", password: "" },
    schema: signupSchema(),
    // A new account keeps a draft, never the password.
    unsaved: { draft: "signup", omit: ["password"] },
  });

  return (
    <AuthShell description={m.auth_signup_description()} title={m.auth_signup_title()}>
      <Form
        confirm={null}
        form={form}
        handleSubmit={async (values) => {
          // A refusal (an email already in use, …) says why; anything else goes to `AppFormProvider`.
          await props.onSignUp(values).catch((error) => {
            if (!(error instanceof AuthError)) {
              throw error;
            }
            toast.error(error.message);
            // A refused sign-up is not a successful submit: the draft stays.
            form.setError("root", { message: error.message, type: "server" });
          });
        }}
      >
        <div className="space-y-5">
          {form.draft?.restored ? <DraftNote onStartOver={form.draft.clear} /> : null}
          <FormField
            control={form.control}
            name="name"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.auth_name_label()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="name"
                    placeholder={m.auth_name_placeholder()}
                    {...field.field}
                  />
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
                <FormLabel>{m.auth_password_label()}</FormLabel>
                <FormControl>
                  <Input autoComplete="new-password" type="password" {...field.field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <SubmitButton className="w-full" size="lg">
            {m.auth_sign_up_button()}
          </SubmitButton>
        </div>
      </Form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {m.auth_have_account_prompt()}{" "}
        <Link className={authLinkClassName} to="/auth/login">
          {m.auth_sign_in_link()}
        </Link>
      </p>
    </AuthShell>
  );
}
