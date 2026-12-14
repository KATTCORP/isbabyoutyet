import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { ResetPasswordView } from "@/components/auth/reset-password-view";
import { resetPasswordThenGo } from "@/lib/auth-client";
import { noIndexMeta } from "@/lib/robots";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/reset-password")({
  // Better Auth redirects here from the email link with `?token=…`, or with
  // `?error=INVALID_TOKEN` when the link is expired or used.
  validateSearch: z.object({
    error: z.string().optional(),
    token: z.string().optional(),
  }),
  head: () => ({
    meta: [{ title: m.auth_meta_reset_password() }, ...noIndexMeta()],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  // Re-render on an in-place language switch.
  Route.useRouteContext({ select: (context) => context.locale });
  const router = useRouter();
  const search = Route.useSearch();
  const token = search.error === undefined ? search.token : undefined;

  return (
    <ResetPasswordView
      onResetPassword={
        token
          ? (values) =>
              resetPasswordThenGo(
                { newPassword: values.password, token },
                { navigate: () => router.navigate({ to: "/auth/login" }) },
              )
          : null
      }
    />
  );
}
