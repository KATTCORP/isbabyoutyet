import type { BrandViewProps } from "@/components/brands/content";
import {
  points,
  sampleSessions,
  sessionAvailability,
  sessionPrice,
} from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { RingsideMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

function Star() {
  return (
    <svg aria-hidden className="size-5 shrink-0 fill-current" viewBox="0 0 20 20">
      <path d="M10 0l2.6 7.4H20l-6 4.6 2.3 8L10 15l-6.3 5 2.3-8-6-4.6h7.4z" />
    </svg>
  );
}

/** One pass of the marquee; the band shows two so the loop is seamless. */
function MarqueeRun(props: { hidden: boolean }) {
  return (
    <span aria-hidden={props.hidden} className="flex shrink-0 items-center gap-8 pr-8">
      {points.map((point) => (
        <span className="flex items-center gap-8" key={point.title()}>
          <span>{point.title()}</span>
          <Star />
        </span>
      ))}
    </span>
  );
}

/**
 * Ringside: sporty and kinetic. Volt on black, condensed caps that lean
 * forward, a marquee and a fight card of tonight's sessions.
 */
export function RingsideView(props: BrandViewProps) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip pt-[env(safe-area-inset-top)]">
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <span className="flex items-center gap-3">
          <RingsideMark className="size-8 sm:size-9" />
          <span className="font-display text-2xl tracking-wide uppercase sm:text-3xl [transform:skewX(-8deg)]">
            {m.app_name()}
          </span>
        </span>
        <div className="flex items-center gap-2">
          <LocaleButtons
            buttonClassName="border-2 border-transparent px-1.5 py-1 text-xs sm:px-2.5 font-extrabold tracking-wider uppercase aria-pressed:border-foreground"
            className="flex items-center gap-1"
            locale={props.locale}
            onLocaleChange={props.onLocaleChange}
          />
          <ModeToggle />
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <section className="mx-auto w-full max-w-6xl px-5 pt-10 pb-14 sm:px-8 sm:pt-16">
          <p className="inline-flex items-center gap-2 bg-highlight px-3 py-1.5 text-xs font-black tracking-[0.2em] text-highlight-foreground uppercase">
            <span className="size-2 animate-pulse rounded-full bg-highlight-foreground" />
            {m.coming_soon()}
          </p>
          <h1 className="ringside-punch mt-6 max-w-5xl font-display text-6xl leading-[0.92] uppercase sm:text-8xl lg:text-[8.5rem]">
            {m.pitch()}
          </h1>
          <p className="ringside-punch mt-8 max-w-xl text-lg font-medium [animation-delay:120ms] sm:text-xl">
            {m.intro()}
          </p>
        </section>

        <div className="-rotate-2 border-y-2 border-foreground bg-highlight py-4 font-display text-3xl text-highlight-foreground uppercase sm:text-4xl">
          <div className="ringside-marquee flex w-max">
            <MarqueeRun hidden={false} />
            <MarqueeRun hidden />
          </div>
        </div>

        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
          <ol className="grid gap-4">
            {points.map((point, index) => (
              <li
                className="border-2 border-foreground bg-card p-5 shadow-[6px_6px_0_var(--highlight)] transition-transform hover:-translate-x-1 hover:-translate-y-1"
                key={point.title()}
              >
                <p className="text-xs font-black tracking-[0.2em] text-muted-foreground uppercase">
                  {m.ringside_round({ number: index + 1 })}
                </p>
                <h2 className="mt-1 font-display text-3xl uppercase">{point.title()}</h2>
                <p className="mt-1 text-sm/relaxed text-muted-foreground">{point.body()}</p>
              </li>
            ))}
          </ol>

          <figure className="self-start border-2 border-foreground bg-foreground text-background dark:bg-card dark:text-foreground">
            <figcaption className="flex items-center justify-between border-b-2 border-current/20 px-5 py-3 text-xs font-black tracking-[0.2em] uppercase">
              <span>{m.ringside_card()}</span>
              <span className="text-highlight">{m.sample_label()}</span>
            </figcaption>
            <p className="px-5 pt-5 font-display text-4xl uppercase">{m.sample_studio()}</p>
            <ul className="p-5">
              {sampleSessions.map((session) => (
                <li
                  className="flex items-center gap-4 border-t border-current/20 py-4"
                  key={session.id}
                >
                  <span className="w-24 shrink-0 font-display text-2xl text-highlight uppercase">
                    {session.time()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold uppercase">{session.title()}</span>
                    <span className="block text-xs opacity-70">
                      {sessionAvailability(session)} / {sessionPrice(session)}
                    </span>
                  </span>
                  <span className="bg-highlight px-3 py-1.5 text-xs font-black tracking-wider text-highlight-foreground uppercase">
                    {m.sample_book()}
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t-2 border-current/20 px-5 py-3 text-xs font-bold tracking-wider uppercase opacity-80">
              {m.sample_pay_with()}
            </p>
          </figure>
        </section>

        <section className="border-t-2 border-foreground">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-5 py-14 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="font-display text-4xl uppercase sm:text-5xl">{m.contact_prompt()}</p>
            <a
              className="inline-flex h-14 shrink-0 items-center gap-3 bg-primary px-7 font-display text-2xl text-primary-foreground uppercase transition-transform hover:translate-x-1"
              href={mailtoHref(props.contactEmail)}
            >
              {m.contact_cta()}
              <svg
                aria-hidden
                className="size-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                viewBox="0 0 24 24"
              >
                <path d="M4 12h15M13 5l7 7-7 7" />
              </svg>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-5 text-xs font-bold tracking-wider uppercase sm:flex-row sm:justify-between sm:px-8">
          <span>{m.footer_copyright()}</span>
          <a className="hover:underline" href={mailtoHref(props.contactEmail)}>
            {props.contactEmail}
          </a>
        </div>
      </footer>
    </div>
  );
}
