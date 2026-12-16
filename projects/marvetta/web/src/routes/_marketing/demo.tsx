import { createFileRoute, useRouter } from "@tanstack/react-router";

import { DemoView } from "@/components/marketing/demo-view";
import { signInThenGo } from "@/lib/auth-client";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_marketing/demo")({
  head: (ctx) =>
    marketingHead({
      description: m.mk_demo_page_lead(),
      locale: ctx.match.context.locale,
      path: "/demo",
      title: pageTitle(m.mk_nav_demo()),
    }),
  component: DemoPage,
});

function DemoPage() {
  const router = useRouter();
  const context = Route.useRouteContext();
  return (
    <DemoView
      demoLogin={hasDemoLogin}
      locale={context.locale}
      onDemoSignIn={(values) =>
        signInThenGo(values, {
          convexClient: context.convexClient,
          navigate: () => router.navigate({ href: "/studio" }),
          queryClient: context.queryClient,
        })
      }
    />
  );
}
