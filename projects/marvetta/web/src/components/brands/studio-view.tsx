import type { BrandViewProps } from "@/components/brands/content";
import {
  points,
  sampleSessions,
  sessionAvailability,
  sessionPrice,
} from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { StudioMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/**
 * Studio: Scandinavian minimal. Gallery white, ink and one sage accent, with
 * an example booking page that floats beside the pitch: the product should
 * disappear behind the coach's own brand.
 */
export function StudioView(props: BrandViewProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 pt-[env(safe-area-inset-top)] sm:px-10">
      <header className="flex h-20 items-center justify-between gap-4">
        <span className="flex items-center gap-2.5">
          <StudioMark className="size-7" />
          <span className="font-display text-xl font-medium tracking-[-0.03em] lowercase">
            {m.app_name()}
          </span>
        </span>
        <div className="flex items-center gap-2">
          <LocaleButtons
            buttonClassName="rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-secondary aria-pressed:text-foreground"
            className="flex items-center gap-1"
            locale={props.locale}
            onLocaleChange={props.onLocaleChange}
          />
          <ModeToggle />
        </div>
      </header>

      <main className="grid flex-1 items-center gap-14 py-14 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
        <div className="studio-rise">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-sm text-muted-foreground">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-highlight opacity-60" />
              <span className="relative size-2 rounded-full bg-highlight" />
            </span>
            {m.coming_soon()}
          </p>
          <h1 className="mt-8 font-display text-5xl leading-[1.02] font-medium tracking-[-0.04em] text-balance sm:text-7xl">
            {m.pitch()}
          </h1>
          <p className="mt-6 font-accent text-2xl text-muted-foreground italic sm:text-3xl">
            {m.studio_tagline()}
          </p>
          <p className="mt-4 max-w-md text-base/relaxed text-pretty text-muted-foreground">
            {m.intro()}
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a
              className="inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-transform hover:-translate-y-0.5"
              href={mailtoHref(props.contactEmail)}
            >
              {m.contact_cta()}
            </a>
            <span className="text-sm text-muted-foreground">{m.contact_prompt()}</span>
          </div>
        </div>

        <figure className="studio-rise studio-float relative [animation-delay:150ms]">
          <figcaption className="mb-3 text-center text-xs tracking-[0.2em] text-muted-foreground uppercase">
            {m.sample_label()}
          </figcaption>
          <div className="overflow-hidden rounded-[calc(var(--radius)*1.75)] border border-border bg-card shadow-[0_40px_80px_-40px_rgb(0_0_0/0.25)]">
            <div className="h-28 bg-[radial-gradient(120%_120%_at_0%_0%,var(--accent),transparent_60%),radial-gradient(120%_120%_at_100%_100%,var(--secondary),var(--muted))]" />
            <div className="-mt-9 px-6 pb-6">
              <span className="flex size-16 items-center justify-center rounded-full border-4 border-card bg-highlight font-display text-2xl text-highlight-foreground">
                {m.sample_studio().charAt(0)}
              </span>
              <p className="mt-3 font-display text-xl font-medium tracking-tight">
                {m.sample_studio()}
              </p>
              <p className="text-sm text-muted-foreground">{m.sample_coach()}</p>
              <ul className="mt-5 divide-y divide-border border-y border-border">
                {sampleSessions.map((session) => (
                  <li className="flex items-center gap-4 py-3.5" key={session.id}>
                    <span className="w-20 shrink-0 text-sm font-medium tabular-nums">
                      {session.time()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{session.title()}</span>
                      <span className="block text-xs text-muted-foreground">
                        {sessionAvailability(session)} · {sessionPrice(session)}
                      </span>
                    </span>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">
                      {m.sample_book()}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-center text-xs text-muted-foreground">
                {m.sample_pay_with()}
              </p>
            </div>
          </div>
        </figure>
      </main>

      <ol className="grid gap-8 border-t border-border py-12 sm:grid-cols-3">
        {points.map((point, index) => (
          <li
            className="studio-rise"
            key={point.title()}
            style={{ animationDelay: `${300 + index * 90}ms` }}
          >
            <h2 className="font-accent text-2xl italic">{point.title()}</h2>
            <p className="mt-2 text-sm/relaxed text-muted-foreground">{point.body()}</p>
          </li>
        ))}
      </ol>

      <footer className="flex flex-col gap-1 border-t border-border py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <span>{m.footer_copyright()}</span>
        <a className="hover:text-foreground" href={mailtoHref(props.contactEmail)}>
          {props.contactEmail}
        </a>
      </footer>
    </div>
  );
}
