/// <reference types="vite/client" />
import { Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import { legacyPolyfillsHeadScripts } from "@workspace/browser-support/head";
import { Toaster } from "@workspace/ui/components/sonner";
import type { ConvexReactClient } from "convex/react";
import { ThemeProvider } from "next-themes";

import type { AppQueryClient } from "@/lib/query-client";
import { useLocale } from "@/lib/use-locale";
import { useSmoothScrollAfterMount } from "@/lib/use-smooth-scroll-after-mount";
import { AppFormProvider } from "@/components/app-form-provider";
import { formDraftCookies } from "@/lib/form-drafts";
import { PreviewBadge, PreviewHeadContent } from "@/components/preview-badge";
import { Logo } from "@/components/site-ui";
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
  queryClient: AppQueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
  // Runs again on the in-place switch's navigation. On the server the locale
  // is ALS-scoped by paraglideMiddleware + custom Accept-Language strategy.
  head: () => {
    const locale = getLocale();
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
        { content: "#0d0b0a", name: "theme-color" },
      ],
      scripts: legacyPolyfillsHeadScripts(),
    };
  },
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const locale = useLocale();
  useSmoothScrollAfterMount();

  return (
    // next-themes sets `data-theme` before React loads, so it differs from the server's.
    <html lang={locale} suppressHydrationWarning>
      <head>
        <PreviewHeadContent deployment={import.meta.env.VITE_PREVIEW_DEPLOYMENT} />
      </head>
      <body className="min-h-dvh antialiased">
        {/*
          Light, dark or auto: `<html data-theme>`, which `styles/app.css`
          reads (`theme-dark:`). Inside `<body>`, not around `<html>` as in
          the other apps, so its script is the body's first child: it sets
          the pick (or the device's) before anything paints, and React
          doesn't log that it can't order a script outside the document.
          No `color-scheme` on `<html>`: the page is dark at its root and
          each surface sets its own, so the black pages' fields stay dark
          in light. No transitions while it switches, so every colour
          changes at once.
        */}
        <ThemeProvider
          attribute="data-theme"
          defaultTheme="system"
          disableTransitionOnChange
          enableColorScheme={false}
          enableSystem
        >
          <AppFormProvider drafts={formDraftCookies}>
            <Outlet />
          </AppFormProvider>
          <Toaster theme="dark" />
          <PreviewBadge deployment={import.meta.env.VITE_PREVIEW_DEPLOYMENT} />
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}

/** Any address that leads nowhere: the logo, what happened, and the way home. */
function NotFoundComponent() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-start justify-center px-5 py-16 sm:px-8">
      <a aria-label={m.not_found_home()} href="/">
        <Logo className="w-56 sm:w-72" />
      </a>
      <h1 className="mt-12 font-display text-5xl uppercase sm:text-6xl">{m.not_found_title()}</h1>
      <a
        className="mt-8 inline-flex min-h-12 items-center bg-primary px-7 text-[0.8125rem] font-semibold tracking-[0.16em] text-primary-foreground uppercase hover:opacity-90"
        href="/"
      >
        {m.not_found_home()}
      </a>
    </main>
  );
}
