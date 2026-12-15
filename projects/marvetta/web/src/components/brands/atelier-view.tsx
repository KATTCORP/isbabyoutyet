import type { BrandViewProps } from "@/components/brands/content";
import { points, sampleSessions, sessionPrice } from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { AtelierMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/** A hairline that draws itself in from the left. */
function Rule(props: { delay: string }) {
  return (
    <hr
      className="atelier-draw border-0 border-t border-foreground/70"
      style={{ animationDelay: props.delay }}
    />
  );
}

/**
 * Atelier: warm editorial. A magazine nameplate in soft Fraunces, terracotta
 * on cream, the selling points as columns and the example studio's week as a
 * printed programme with dotted leaders.
 */
export function AtelierView(props: BrandViewProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 pt-[env(safe-area-inset-top)] sm:px-10">
      <header className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
        <span className="flex items-center gap-3 font-accent italic">
          <AtelierMark className="size-8" />
          {m.atelier_issue()}
          <span className="text-muted-foreground">{m.atelier_city()}</span>
        </span>
        <div className="flex items-center gap-2">
          <LocaleButtons
            buttonClassName="px-2 py-1 text-muted-foreground underline-offset-4 hover:text-foreground aria-pressed:text-foreground aria-pressed:underline"
            className="flex items-center gap-1"
            locale={props.locale}
            onLocaleChange={props.onLocaleChange}
          />
          <ModeToggle />
        </div>
      </header>
      <Rule delay="0ms" />
      <p className="atelier-nameplate py-4 text-center font-display text-[clamp(4rem,17vw,12rem)] leading-[0.85] tracking-[-0.03em] italic">
        {m.app_name()}
      </p>
      <Rule delay="120ms" />
      <div className="mt-1 border-t border-foreground/70" />
      <p className="py-3 text-center text-xs tracking-[0.3em] text-muted-foreground uppercase">
        {m.coming_soon()}
      </p>

      <main className="flex-1 py-10 sm:py-16">
        <h1 className="mx-auto max-w-4xl text-center font-display text-4xl leading-[1.05] font-light text-balance sm:text-6xl">
          {m.pitch()}
        </h1>
        <p className="atelier-dropcap mx-auto mt-10 max-w-2xl text-lg/relaxed text-pretty sm:text-xl/relaxed">
          {m.intro()}
        </p>

        <ol className="mt-16 grid border-y border-foreground/70 sm:grid-cols-3 sm:divide-x sm:divide-foreground/30">
          {points.map((point, index) => (
            <li className="py-8 sm:px-8 sm:first:pl-0 sm:last:pr-0" key={point.title()}>
              <span className="font-display text-6xl text-primary italic">{index + 1}</span>
              <h2 className="mt-3 font-display text-2xl font-medium">{point.title()}</h2>
              <p className="mt-2 text-sm/relaxed text-muted-foreground">{point.body()}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16 grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="font-display text-3xl leading-tight italic sm:text-4xl">
              {m.contact_prompt()}
            </p>
            <a
              className="group mt-6 inline-flex items-center gap-3 border-b-2 border-primary pb-1 text-lg font-medium text-primary"
              href={mailtoHref(props.contactEmail)}
            >
              {m.contact_cta()}
              <span aria-hidden className="transition-transform group-hover:translate-x-1">
                <svg
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 16 16"
                >
                  <path d="M1 8h13M9 3l5 5-5 5" />
                </svg>
              </span>
            </a>
          </div>

          <figure className="border border-foreground/70 bg-card p-6 shadow-[8px_8px_0_var(--accent)] sm:p-8">
            <figcaption className="text-center text-xs tracking-[0.3em] text-muted-foreground uppercase">
              {m.sample_label()}
            </figcaption>
            <p className="mt-3 text-center font-display text-3xl italic">{m.sample_studio()}</p>
            <p className="text-center text-sm text-muted-foreground">{m.atelier_programme()}</p>
            <ul className="mt-6 grid gap-4">
              {sampleSessions.map((session) => (
                <li key={session.id}>
                  <span className="flex items-baseline gap-2">
                    <span className="font-display text-lg">{session.title()}</span>
                    <span
                      aria-hidden
                      className="flex-1 border-b border-dotted border-foreground/50"
                    />
                    <span className="font-display text-lg text-primary tabular-nums">
                      {sessionPrice(session)}
                    </span>
                  </span>
                  <span className="text-sm text-muted-foreground italic">
                    {session.time()}, {session.length()}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-6 border-t border-foreground/30 pt-4 text-center text-sm">
              {m.sample_pay_with()}
            </p>
          </figure>
        </div>
      </main>

      <footer className="flex flex-col gap-1 border-t border-foreground/70 py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <span className="font-accent italic">{m.footer_copyright()}</span>
        <a className="hover:text-foreground" href={mailtoHref(props.contactEmail)}>
          {props.contactEmail}
        </a>
      </footer>
    </div>
  );
}
