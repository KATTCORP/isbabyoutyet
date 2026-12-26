import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { LoginView } from "@/components/auth/login-view";
import { signInThenGo } from "@/lib/auth-client";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { noIndexMeta } from "@/lib/robots";
import { loginRedirectTarget } from "@/lib/safe-redirect";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/login")({
  validateSearch: z.object({
    redirect: z.string().optional(),
  }),
  head: () => ({
    meta: [{ title: m.auth_meta_login() }, ...noIndexMeta()],
  }),
  component: LoginPage,
});

function LoginPage() {
  // Re-render on an in-place language switch.
  useLocale();
  const router = useRouter();
  const redirect = Route.useSearch({ select: (search) => search.redirect });
  const context = Route.useRouteContext();

  return (
    <LoginView
      demoLoginEnabled={hasDemoLogin}
      onSignIn={(values) =>
        signInThenGo(values, {
          convexClient: context.convexClient,
          navigate: () => router.navigate({ href: loginRedirectTarget(redirect), replace: true }),
          queryClient: context.queryClient,
        })
      }
    />
  );
}
