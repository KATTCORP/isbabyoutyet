/**
 * The chrome around every marketing page: a sticky nav (a `<details>` menu
 * on phones), the language switch, and the footer with every link, the
 * company and the contact address.
 */
import { Link } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import { cn } from "cn";
import { MenuIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { primaryButtonClass } from "@/components/marketing/marketing-ui";
import { companyName, contactEmail, mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

type NavLink = { label: () => string; to: LinkProps["to"] };

const NAV_LINKS: ReadonlyArray<NavLink> = [
  { label: () => m.mk_nav_features(), to: "/features" },
  { label: () => m.mk_nav_pricing(), to: "/pricing" },
  { label: () => m.mk_nav_demo(), to: "/demo" },
  { label: () => m.mk_nav_help(), to: "/help" },
];

const FOOTER_COLUMNS: ReadonlyArray<{ links: ReadonlyArray<NavLink>; title: () => string }> = [
  {
    links: [
      { label: () => m.mk_nav_features(), to: "/features" },
      { label: () => m.mk_nav_pricing(), to: "/pricing" },
      { label: () => m.mk_nav_demo(), to: "/demo" },
      { label: () => m.mk_cta_invite(), to: "/invite" },
    ],
    title: () => m.mk_footer_product(),
  },
  {
    links: [
      { label: () => m.mk_nav_help(), to: "/help" },
      { label: () => m.mk_nav_faq(), to: "/faq" },
      { label: () => m.mk_nav_contact(), to: "/contact" },
      { label: () => m.coach_sign_in(), to: "/auth/login" },
    ],
    title: () => m.mk_footer_support(),
  },
  {
    links: [
      { label: () => m.mk_nav_about(), to: "/about" },
      { label: () => m.mk_nav_terms(), to: "/terms" },
      { label: () => m.mk_nav_privacy(), to: "/privacy" },
    ],
    title: () => m.mk_footer_company(),
  },
];

const localeLabels = {
  "en-GB": () => m.locale_en_gb(),
  sv: () => m.locale_sv(),
} satisfies Record<Locale, () => string>;

const localeShort = {
  "en-GB": () => m.site_language_en_short(),
  sv: () => m.site_language_sv_short(),
} satisfies Record<Locale, () => string>;

/** EN / SV: the current one marked, the other switches in place. */
function LanguageSwitch(props: {
  className: string;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}) {
  return (
    <div
      aria-label={m.language()}
      className={cn("flex items-center gap-1", props.className)}
      role="group"
    >
      {locales.map((locale) => (
        <button
          aria-label={localeLabels[locale]()}
          aria-pressed={locale === props.locale}
          className="locale-tab"
          key={locale}
          lang={locale}
          onClick={() => {
            if (locale !== props.locale) {
              props.onLocaleChange(locale);
            }
          }}
          type="button"
        >
          {localeShort[locale]()}
        </button>
      ))}
    </div>
  );
}

/** The wordmark: the stopwatch and the name, a link home. */
function Wordmark(props: { className: string }) {
  return (
    <Link className={cn("flex items-center gap-2.5", props.className)} to="/">
      <Logo className="size-9 shrink-0" />
      <span className="font-display text-3xl">{m.app_name()}</span>
    </Link>
  );
}

const navLinkClass = "mk-nav-link";

/** While the site is gated: a thin strip saying this browser sees it early. */
function EarlyAccessBar() {
  return (
    <div className="mk-early-bar">
      <span className="mk-early-bar__flag">{m.early_access_eyebrow()}</span>
      <span className="hidden sm:inline">{m.early_access_bar()}</span>
      <a className="mk-early-bar__link" href="/early-access">
        {m.early_access_bar_manage()}
      </a>
    </div>
  );
}

/**
 * Every marketing page sits in this. `path` keys the phone menu, so it
 * closes when a link in it navigates.
 *
 * @internal
 */
export function MarketingShellView(props: {
  children: ReactNode;
  /** The gate is up and this browser has early access: say so on every page. */
  earlyAccess: boolean;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  path: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col" data-marketing="">
      <a
        className="sr-only z-50 rounded-full bg-mk-ink px-4 py-2 text-mk-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        href="#main"
      >
        {m.mk_skip_to_content()}
      </a>
      <header className="mk-header sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
        {props.earlyAccess ? <EarlyAccessBar /> : null}
        <div className="mx-auto flex h-[4.5rem] w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Wordmark className="" />
          <nav aria-label={m.mk_nav_label()} className="hidden items-center gap-0.5 md:flex">
            {NAV_LINKS.map((link) => (
              <Link className={navLinkClass} key={link.to} to={link.to}>
                {link.label()}
              </Link>
            ))}
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <LanguageSwitch
              className=""
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
            />
            <Link className="mk-nav-link" to="/auth/login">
              {m.coach_sign_in()}
            </Link>
            <Link className={cn(primaryButtonClass, "min-h-10 px-4 text-lg")} to="/invite">
              {m.mk_cta_invite()}
            </Link>
          </div>
          <details className="mk-details group md:hidden" key={props.path}>
            <summary
              aria-label={m.mk_menu()}
              className="flex size-10 items-center justify-center rounded-md border-2 border-mk-ink"
            >
              <MenuIcon aria-hidden="true" className="size-5 group-open:hidden" />
              <XIcon aria-hidden="true" className="hidden size-5 group-open:block" />
            </summary>
            <div className="absolute inset-x-0 top-full border-b-4 border-mk-track bg-mk-paper px-5 pt-4 pb-6">
              <nav aria-label={m.mk_nav_label()} className="flex flex-col">
                {NAV_LINKS.map((link) => (
                  <Link
                    className="mk-display border-b border-mk-line/60 py-3.5 text-2xl"
                    key={link.to}
                    to={link.to}
                  >
                    {link.label()}
                  </Link>
                ))}
              </nav>
              <div className="mt-5 flex flex-col gap-3">
                <Link className={primaryButtonClass} to="/invite">
                  {m.mk_cta_invite()}
                </Link>
                <div className="flex items-center justify-between gap-3">
                  <Link className="mk-nav-link" to="/auth/login">
                    {m.coach_sign_in()}
                  </Link>
                  <LanguageSwitch
                    className=""
                    locale={props.locale}
                    onLocaleChange={props.onLocaleChange}
                  />
                </div>
              </div>
            </div>
          </details>
        </div>
      </header>

      <main className="flex-1" id="main">
        {props.children}
      </main>

      <footer className="mk-footer px-5 pt-16 pb-10 sm:px-8">
        <div className="mx-auto grid w-full max-w-6xl gap-12 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div className="flex flex-col items-start gap-4">
            <Wordmark className="" />
            <p className="max-w-xs text-sm leading-relaxed opacity-80">{m.mk_footer_blurb()}</p>
            <a
              className="font-mono text-sm font-bold text-mk-lime hover:underline"
              href={mailtoHref(contactEmail)}
            >
              {contactEmail}
            </a>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <nav aria-label={column.title()} className="flex flex-col gap-3" key={column.title()}>
              <span className="mk-eyebrow text-mk-lime">{column.title()}</span>
              {column.links.map((link) => (
                <Link
                  className="text-[0.95rem] opacity-85 transition-opacity hover:opacity-100"
                  key={link.to}
                  to={link.to}
                >
                  {link.label()}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="mx-auto mt-14 flex w-full max-w-6xl flex-col gap-4 border-t border-mk-on-night/20 pt-6 font-mono text-sm opacity-90 sm:flex-row sm:items-center sm:justify-between">
          <span>{m.mk_footer_legal({ company: companyName })}</span>
          <div className="flex items-center gap-3">
            <LanguageSwitch
              className=""
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
            />
            <ModeToggle />
          </div>
        </div>
      </footer>
    </div>
  );
}
