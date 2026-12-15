/// <reference types="vite/client" />
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router";
import { legacyPolyfillsHeadScripts } from "@workspace/browser-support/head";
import { ThemeProvider } from "next-themes";

import { BrandPicker } from "@/components/brand-picker";
import { chooseBrand } from "@/lib/brand-choice";
import type { BrandCookieStore } from "@/lib/brand-choice";
import { brandStyleSheet, brands } from "@/lib/brands";
import { siteUrl } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { getLocale, locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import appCss from "@/styles/app.css?url";
import { buttonVariants } from "@workspace/ui/components/button";
import { TooltipProvider } from "@workspace/ui/components/tooltip";

const ogLocales = {
  "en-GB": "en_GB",
  sv: "sv_SE",
} as const satisfies Record<Locale, string>;

export const Route = createRootRouteWithContext<{
  brandCookies: BrandCookieStore;
  locale: Locale;
}>()({
  // Synchronous, so no loader waits on it. Locale is ALS-scoped by
  // paraglideMiddleware + custom Accept-Language strategy. The brand comes
  // from `?brand=`, then the saved cookie (production always gets the
  // default); on the server, so the first HTML already wears it.
  beforeLoad: (ctx) => ({
    brand: chooseBrand(ctx.location.searchStr, {
      enabled: BRAND_PICKER,
      store: ctx.context.brandCookies,
    }),
    locale: getLocale(),
  }),
  component: RootComponent,
  head: (ctx) => {
    const locale = ctx.match.context.locale;
    const brand = brands[ctx.match.context.brand];
    return {
      links: [
        { href: appCss, rel: "stylesheet" },
        // The brand's fonts, motif and motion: only the showing brand's.
        ...(brand.stylesheet === null ? [] : [{ href: brand.stylesheet, rel: "stylesheet" }]),
        { href: brand.favicon, rel: "icon", type: "image/svg+xml" },
        { href: siteUrl, rel: "canonical" },
      ],
      meta: [
        { charSet: "utf8" },
        {
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
          name: "viewport",
        },
        { title: m.meta_title() },
        { content: m.meta_description(), name: "description" },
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
        // One brand color: the head dedupes meta by `name`, so a light/dark pair
        // would collapse to the last entry.
        { content: brand.themeColor, name: "theme-color" },
      ],
      scripts: legacyPolyfillsHeadScripts(),
    };
  },
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const brand = Route.useRouteContext({ select: (context) => context.brand });

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <TooltipProvider>
        <html data-brand={brand} lang={locale}>
          <head>
            <HeadContent />
            <style>{brandStyleSheet(brands[brand])}</style>
          </head>
          <body className="min-h-dvh antialiased">
            <Outlet />
            <BrandPicker brand={brand} enabled={BRAND_PICKER} />
            <Scripts />
          </body>
        </html>
      </TooltipProvider>
    </ThemeProvider>
  );
}

function NotFoundComponent() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="font-display text-3xl font-semibold">{m.not_found_title()}</h1>
      <Link className={buttonVariants({ variant: "outline" })} to="/">
        {m.not_found_back()}
      </Link>
    </main>
  );
}
