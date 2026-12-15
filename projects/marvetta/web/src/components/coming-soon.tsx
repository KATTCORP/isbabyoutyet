import type { BrandViewProps } from "@/components/brands/content";
import { points } from "@/components/brands/content";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { Badge } from "@workspace/ui/components/badge";
import { buttonVariants } from "@workspace/ui/components/button";
import { Button } from "@workspace/ui/components/button";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

const localeLabels = {
  "en-GB": () => m.locale_en_gb(),
  sv: () => m.locale_sv(),
} satisfies Record<Locale, () => string>;

/**
 * The whole coming-soon page in the Plum brand, the look marvetta.com launched
 * with: wordmark, pitch, the three selling points and a way to get in touch.
 * Presentational: the `/` route passes the locale and the switch handler.
 */
export function ComingSoonView(props: BrandViewProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 pt-[env(safe-area-inset-top)] sm:px-8">
      <header className="flex h-16 items-center justify-between gap-4 sm:h-20">
        <span className="flex items-center gap-2.5">
          <img alt="" className="size-8 rounded-lg" height={32} src="/favicon.svg" width={32} />
          <span className="font-display text-2xl font-semibold tracking-tight">{m.app_name()}</span>
        </span>
        <div className="flex items-center gap-1">
          <nav aria-label={m.language()} className="flex items-center gap-0.5">
            {locales.map((locale) => (
              <Button
                aria-pressed={locale === props.locale}
                className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
                key={locale}
                lang={locale}
                onClick={() => {
                  if (locale !== props.locale) {
                    props.onLocaleChange(locale);
                  }
                }}
                size="sm"
                type="button"
                variant="ghost"
              >
                {localeLabels[locale]()}
              </Button>
            ))}
          </nav>
          <ModeToggle />
        </div>
      </header>

      <main className="flex flex-1 flex-col justify-center py-12 sm:py-20">
        <Badge className="mb-6" variant="secondary">
          {m.coming_soon()}
        </Badge>
        <h1 className="max-w-3xl font-display text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
          {m.pitch()}
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-pretty text-muted-foreground sm:text-xl">
          {m.intro()}
        </p>

        <ul className="mt-12 grid gap-4 sm:grid-cols-3">
          {points.map((point) => (
            <li
              className="rounded-xl border border-border/80 bg-card/80 p-5 shadow-sm"
              key={point.title()}
            >
              <span aria-hidden className="mb-4 block h-1 w-8 rounded-full bg-primary" />
              <h2 className="font-display text-lg font-semibold">{point.title()}</h2>
              <p className="mt-1.5 text-sm/relaxed text-muted-foreground">{point.body()}</p>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
          <p className="text-base text-muted-foreground">{m.contact_prompt()}</p>
          <a className={buttonVariants()} href={mailtoHref(props.contactEmail)}>
            {m.contact_cta()}
          </a>
        </div>
      </main>

      <footer className="flex flex-col gap-1 border-t border-border/70 py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <span>{m.footer_copyright()}</span>
        <a
          className="underline-offset-4 hover:text-foreground hover:underline"
          href={mailtoHref(props.contactEmail)}
        >
          {props.contactEmail}
        </a>
      </footer>
    </div>
  );
}
