/// <reference types="vite/client" />
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useMatch,
} from "@tanstack/react-router";
import { legacyPolyfillsHeadScripts } from "@workspace/browser-support/head";
import { ThemeProvider } from "next-themes";

import type { AuthConvexClient } from "@/lib/auth-client";
import { launchAttributes, launchFromDocument } from "@/lib/launch-state";
import type { AppQueryClient } from "@/lib/query-client";
import { siteUrl } from "@/lib/site";
import { studioColorScheme } from "@/lib/studio-site";
import { studioThemeAttributes } from "@/lib/studio-theme";
import { m } from "@/paraglide/messages";
import { getLocale, locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import appCss from "@/styles/app.css?url";
import { buttonVariants } from "@workspace/ui/components/button";
import { Toaster } from "@workspace/ui/components/sonner";
import { TooltipProvider } from "@workspace/ui/components/tooltip";

const ogLocales = {
  "en-GB": "en_GB",
  sv: "sv_SE",
} as const satisfies Record<Locale, string>;

/** What the router gives every route (`getRouter`). */
export type RouterContext = {
  /** The browser's live client (`ConvexReactClient`), as the auth flows use it. */
  convexClient: AuthConvexClient;
  locale: Locale;
  /**
   * The language the visitor picked themselves (the language cookie), or
   * null: read when called, so a loader sees a choice made a moment ago.
   */
  localeChoice: () => Locale | null;
  queryClient: AppQueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  // Synchronous, so no loader waits on it. Locale is ALS-scoped by
  // paraglideMiddleware + custom Accept-Language strategy.
  beforeLoad: () => ({ locale: getLocale() }),
  // The launch gate's verdict for this browser, from the request middleware
  // (`start.ts`). Only the server knows it; in the browser the loader reads
  // back what the server rendered onto `<html>`.
  loader: (ctx) => ({ launch: ctx.serverContext?.launch ?? launchFromDocument() }),
  component: RootComponent,
  head: (ctx) => {
    const locale = ctx.match.context.locale;
    // Studio and marketing pages name their own canonical address and Open
    // Graph URL (links aren't deduplicated, so the root leaves its out).
    const ownCanonical = ctx.matches.some(
      (match) => match.routeId.startsWith("/$handle") || match.routeId.startsWith("/_marketing"),
    );
    return {
      links: [
        { href: appCss, rel: "stylesheet" },
        { href: "/favicon.svg", rel: "icon", type: "image/svg+xml" },
        ...(ownCanonical ? [] : [{ href: siteUrl, rel: "canonical" }]),
      ],
      meta: [
        { charSet: "utf8" },
        {
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
          name: "viewport",
        },
        { title: m.meta_title() },
        { content: m.meta_description(), name: "description" },
        // Only `/` may be indexed; it overrides this (the deepest route wins).
        { content: "noindex", name: "robots" },
        { content: m.app_name(), property: "og:site_name" },
        { content: m.meta_title(), property: "og:title" },
        { content: m.meta_description(), property: "og:description" },
        { content: "website", property: "og:type" },
        { content: siteUrl, property: "og:url" },
        { content: ogLocales[locale], property: "og:locale" },
        ...locales
          .filter((other) => other !== locale)
          .map((other) => ({ content: ogLocales[other], property: "og:locale:alternate" })),
        { content: "summary", name: "twitter:card" },
        // One colour, the tartan red: the head dedupes meta by `name`, so a
        // light/dark pair would collapse to the last entry.
        { content: "#D8452B", name: "theme-color" },
      ],
      scripts: legacyPolyfillsHeadScripts(),
    };
  },
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const appLocale = Route.useRouteContext({ select: (context) => context.locale });
  const launch = Route.useLoaderData({ select: (data) => data.launch });
  // On a studio page the document takes the studio's language, theme and
  // accent, so dialogs portalled into <body> are themed too.
  const studio = useMatch({
    from: "/$handle",
    select: (match) => match.loaderData,
    shouldThrow: false,
  });

  return (
    <TooltipProvider>
      {/* next-themes sets the class and color-scheme on <html> before React
          loads, so those attributes legitimately differ from the server's. */}
      <html
        lang={studio?.locale ?? appLocale}
        suppressHydrationWarning
        {...launchAttributes(launch)}
      >
        <head>
          <HeadContent />
        </head>
        <body
          className="min-h-dvh antialiased"
          {...(studio ? studioThemeAttributes(studio.look) : null)}
        >
          {/* Inside <body>, not around <html>, so its inline script is the
              body's first child: it sets the theme before anything paints,
              and React doesn't log that it can't order a script outside the
              document. */}
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            // A studio page wears the coach's theme, which has its own light
            // or dark palette: the visitor's OS colour mode doesn't repaint it.
            forcedTheme={studio ? studioColorScheme(studio.look.theme) : undefined}
          >
            <Outlet />
            <Toaster />
          </ThemeProvider>
          <Scripts />
        </body>
      </html>
    </TooltipProvider>
  );
}

function NotFoundComponent() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="font-display text-4xl">{m.not_found_title()}</h1>
      <Link className={buttonVariants({ variant: "outline" })} to="/">
        {m.not_found_back()}
      </Link>
    </main>
  );
}
