import { createFileRoute, useRouter } from "@tanstack/react-router";

import { SignupView } from "@/components/auth/signup-view";
import { signUpThenGo } from "@/lib/auth-client";
import { noIndexMeta } from "@/lib/robots";
import { SIGNED_IN_HOME } from "@/lib/safe-redirect";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/signup")({
  head: () => ({
    meta: [{ title: m.auth_meta_signup() }, ...noIndexMeta()],
  }),
  component: SignupPage,
});

function SignupPage() {
  // Re-render on an in-place language switch.
  useLocale();
  const router = useRouter();
  const context = Route.useRouteContext();

  return (
    <SignupView
      onSignUp={(values) =>
        signUpThenGo(values, {
          convexClient: context.convexClient,
          navigate: () => router.navigate({ href: SIGNED_IN_HOME, replace: true }),
          queryClient: context.queryClient,
        })
      }
    />
  );
}
