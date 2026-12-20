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

import { AuthShell, authLinkClassName } from "@/components/auth/auth-shell";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { AuthError } from "@/lib/auth-error";
import { m } from "@/paraglide/messages";

function forgotPasswordSchema() {
  return z.object({
    email: z.string().trim().check(z.email(m.auth_validation_email_invalid())),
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
  const form = useStandardForm({
    defaultValues: { email: "" },
    schema: forgotPasswordSchema(),
  });

  return (
    <AuthShell
      description={props.sent ? m.auth_forgot_sent_description() : m.auth_forgot_description()}
      title={m.auth_forgot_title()}
    >
      {props.sent ? (
        <div className="space-y-5 text-sm text-muted-foreground">
          <p>{m.auth_forgot_sent_body()}</p>
          <Link
            className={buttonVariants({ className: "w-full", variant: "outline" })}
            to="/auth/login"
          >
            {m.auth_back_to_sign_in()}
          </Link>
        </div>
      ) : (
        <>
          <Form
            confirm={null}
            form={form}
            guard={false}
            handleSubmit={async (values) => {
              // A refusal (rate limited, …) says why; anything else goes to `AppFormProvider`.
              await props.onRequestReset(values).catch((error) => {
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
              <SubmitButton className="w-full" size="lg">
                {m.auth_send_reset_link_button()}
              </SubmitButton>
            </div>
          </Form>
          <p className="mt-6 text-center text-sm">
            <Link className={authLinkClassName} to="/auth/login">
              {m.auth_back_to_sign_in()}
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
