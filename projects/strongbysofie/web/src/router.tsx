import { createRouter } from "@tanstack/react-router";
import { addRouterTracing, reportRouterError } from "@workspace/sentry/browser";

import "@/lib/paraglide-setup";
import { registerAcceptLanguageStrategy } from "@/lib/locale-strategy";
import { routeTree } from "./routeTree.gen";
import { baseLocale } from "./paraglide/runtime";

registerAcceptLanguageStrategy();

export function getRouter() {
  const router = createRouter({
    context: {
      locale: baseLocale,
    },
    defaultHashScrollIntoView: { behavior: "smooth", block: "start" },
    defaultOnCatch: reportRouterError,
    defaultPreload: "viewport",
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
