/// <reference types="vite/client" />
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import { legacyPolyfillsHeadScripts } from "@workspace/browser-support/head";
import { Toaster } from "@workspace/ui/components/sonner";
import type { ConvexReactClient } from "convex/react";

import type { AppQueryClient } from "@/lib/query-client";
import { useSmoothScrollAfterMount } from "@/lib/use-smooth-scroll-after-mount";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import appCss from "@/styles/app.css?url";

function ogLocale(locale: Locale) {
  switch (locale) {
    case "sv":
      return "sv_SE";
    case "en":
      return "en_GB";
    default: {
      const _exhaustive: never = locale;
      return _exhaustive;
    }
  }
}

/** What the router gives every route (`getRouter`). */
export type RouterContext = {
  convexClient: ConvexReactClient;
  locale: Locale;
  queryClient: AppQueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  // Synchronous, so no loader waits on it. Locale is ALS-scoped by
  // paraglideMiddleware + custom Accept-Language strategy.
  beforeLoad: () => ({ locale: getLocale() }),
  component: RootComponent,
  head: (ctx) => {
    const locale = ctx.match.context.locale;
    return {
      links: [
        { href: appCss, rel: "stylesheet" },
        { href: "/favicon.svg", rel: "icon", type: "image/svg+xml" },
        { href: "/apple-touch-icon.png", rel: "apple-touch-icon" },
      ],
      meta: [
        { charSet: "utf8" },
        {
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
          name: "viewport",
        },
        { title: m.app_name() },
        { content: m.site_summary(), name: "description" },
        { content: m.app_name(), property: "og:site_name" },
        { content: ogLocale(locale), property: "og:locale" },
        { content: "#140d13", name: "theme-color" },
      ],
      scripts: legacyPolyfillsHeadScripts(),
    };
  },
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const { locale } = Route.useRouteContext();
  useSmoothScrollAfterMount();

  return (
    <html lang={locale}>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh antialiased">
        <Outlet />
        <Toaster theme="dark" />
        <Scripts />
      </body>
    </html>
  );
}

function NotFoundComponent() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <h1 className="font-display text-5xl uppercase">{m.not_found_title()}</h1>
      <a className="mt-6 inline-block font-semibold text-primary underline" href="/">
        {m.not_found_home()}
      </a>
    </main>
  );
}
