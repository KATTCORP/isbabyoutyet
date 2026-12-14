import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { ForgotPasswordView } from "@/components/auth/forgot-password-view";
import { requestPasswordResetThenGo } from "@/lib/auth-client";
import { noIndexMeta } from "@/lib/robots";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/forgot-password")({
  validateSearch: z.object({
    // TanStack JSON-parses `?sent=1` as a number; keep the success flag
    // after a cold load of the same URL the form navigates to.
    sent: z
      .union([z.literal("1"), z.literal(1)])
      .optional()
      .transform((value) => (value === undefined ? undefined : ("1" as const))),
  }),
  head: () => ({
    meta: [{ title: m.auth_meta_forgot_password() }, ...noIndexMeta()],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  // Re-render on an in-place language switch.
  Route.useRouteContext({ select: (context) => context.locale });
  const navigate = Route.useNavigate();
  const sent = Route.useSearch({ select: (search) => search.sent === "1" });

  return (
    <ForgotPasswordView
      onRequestReset={(values) =>
        requestPasswordResetThenGo(values, {
          navigate: () => navigate({ replace: true, search: { sent: "1" } }),
        })
      }
      sent={sent}
    />
  );
}
