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

import { AuthShell, authLinkClassName } from "@/components/auth/auth-shell";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { m } from "@/paraglide/messages";

function forgotPasswordSchema() {
  return z.object({
    email: z.string().trim().check(z.email(m.validation_email_invalid())),
  });
}

/**
 * Forgot-password form. Success is URL-driven (`?sent=1`), so the page shows
 * the same "check your inbox" whether or not the address has an account.
 */
export function ForgotPasswordView(props: {
  onRequestReset: (values: { email: string }) => Promise<void>;
  sent: boolean;
}) {
  const form = useZodForm({
    defaultValues: { email: "" },
    schema: forgotPasswordSchema(),
  });

  return (
    <AuthShell
      description={props.sent ? m.forgot_sent_description() : m.forgot_description()}
      title={m.forgot_title()}
    >
      {props.sent ? (
        <div className="space-y-5 text-sm text-muted-foreground">
          <p>{m.forgot_sent_body()}</p>
          <Link
            className={buttonVariants({ className: "w-full", variant: "outline" })}
            to="/auth/login"
          >
            {m.back_to_sign_in()}
          </Link>
        </div>
      ) : (
        <>
          <Form form={form} handleSubmit={props.onRequestReset}>
            <div className="space-y-5">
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
              <SubmitButton className="w-full" size="lg">
                {m.send_reset_link_button()}
              </SubmitButton>
            </div>
          </Form>
          <p className="mt-6 text-center text-sm">
            <Link className={authLinkClassName} to="/auth/login">
              {m.back_to_sign_in()}
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
