import { createRouter } from "@tanstack/react-router";
import { addRouterTracing, reportRouterError } from "@workspace/sentry/browser";

import "@/lib/paraglide-setup";
import { brandCookieStore } from "@/lib/brand-choice";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { routeTree } from "./routeTree.gen";
import { baseLocale } from "./paraglide/runtime";

registerAcceptLanguageStrategy();

export function getRouter() {
  const router = createRouter({
    context: {
      brandCookies: brandCookieStore(),
      locale: baseLocale,
    },
    defaultOnCatch: reportRouterError,
    defaultPreload: "intent",
    routeTree,
    scrollRestoration: true,
  });
  addRouterTracing(router);
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
