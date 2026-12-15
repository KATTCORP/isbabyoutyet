import type { BrandViewProps } from "@/components/brands/content";
import { ordinal, points, sampleSessions, sessionAvailability } from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { SignalMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/**
 * Signal: a bold Swiss poster. Heavy Inter Tight on a strict grid, one cobalt,
 * monospaced labels and a departure board of sessions, closed by a wordmark
 * as wide as the page.
 */
export function SignalView(props: BrandViewProps) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip pt-[env(safe-area-inset-top)]">
      <header className="mx-auto grid w-full max-w-7xl grid-cols-2 items-center gap-4 border-b-2 border-foreground px-5 py-4 sm:grid-cols-4 sm:px-8">
        <span className="flex items-center gap-2.5">
          <SignalMark className="size-8" />
          <span className="font-display text-lg font-black tracking-[-0.04em] uppercase">
            {m.app_name()}
          </span>
        </span>
        <span className="hidden font-accent text-xs tracking-wider uppercase sm:block">
          {m.signal_city()}
        </span>
        <span className="hidden font-accent text-xs tracking-wider whitespace-pre sm:block">
          {m.signal_coordinates()}
        </span>
        <div className="flex items-center justify-end gap-1">
          <LocaleButtons
            buttonClassName="px-2 py-1 font-accent text-xs uppercase aria-pressed:bg-foreground aria-pressed:text-background"
            className="flex items-center"
            locale={props.locale}
            onLocaleChange={props.onLocaleChange}
          />
          <ModeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-5 sm:px-8">
        <section className="grid gap-10 border-b-2 border-foreground py-12 sm:py-16 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="flex items-center gap-2 font-accent text-xs tracking-wider uppercase">
              <span className="size-2.5 animate-pulse bg-highlight" />
              {m.coming_soon()}
            </p>
            <h1 className="signal-slide mt-6 font-display text-6xl leading-[0.88] font-black tracking-[-0.045em] text-balance sm:text-8xl">
              {m.pitch()}
            </h1>
          </div>
          <div className="flex flex-col justify-end gap-6 lg:col-span-4">
            <p className="text-lg/snug font-medium text-pretty">{m.intro()}</p>
            <a
              className="inline-flex h-14 items-center justify-between bg-primary px-5 font-bold text-primary-foreground transition-colors hover:bg-foreground hover:text-background"
              href={mailtoHref(props.contactEmail)}
            >
              {m.contact_cta()}
              <svg
                aria-hidden
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 20 20"
              >
                <path d="M4 16 16 4M7 4h9v9" />
              </svg>
            </a>
          </div>
        </section>

        <section className="grid border-b-2 border-foreground sm:grid-cols-3 sm:divide-x-2 sm:divide-foreground">
          {points.map((point, index) => (
            <article className="py-8 sm:px-6 sm:first:pl-0" key={point.title()}>
              <span className="font-display text-5xl font-black tracking-tighter text-primary">
                {ordinal(index)}
              </span>
              <h2 className="mt-4 text-xl font-bold tracking-tight">{point.title()}</h2>
              <p className="mt-2 text-sm/relaxed text-muted-foreground">{point.body()}</p>
            </article>
          ))}
        </section>

        <section className="py-12">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-2xl font-black tracking-tight">{m.signal_board()}</h2>
            <p className="font-accent text-xs text-muted-foreground uppercase">
              {m.sample_label()}
            </p>
          </div>
          <table className="mt-4 w-full border-collapse bg-foreground font-accent text-sm text-background dark:bg-card dark:text-foreground">
            <caption className="sr-only">{m.sample_studio()}</caption>
            <thead>
              <tr className="text-left text-xs uppercase opacity-60">
                <th className="px-4 py-3 font-normal">{m.signal_time()}</th>
                <th className="px-4 py-3 font-normal">{m.signal_session()}</th>
                <th className="hidden px-4 py-3 font-normal sm:table-cell">{m.signal_status()}</th>
              </tr>
            </thead>
            <tbody>
              {sampleSessions.map((session, index) => (
                <tr
                  className="signal-flip border-t border-current/20"
                  key={session.id}
                  style={{ animationDelay: `${600 + index * 120}ms` }}
                >
                  <td className="px-4 py-4 whitespace-nowrap text-highlight">{session.time()}</td>
                  <td className="px-4 py-4">{session.title()}</td>
                  <td className="hidden px-4 py-4 sm:table-cell">{sessionAvailability(session)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 font-accent text-xs text-muted-foreground">{m.sample_pay_with()}</p>
        </section>
      </main>

      <footer className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-1 px-5 pt-6 font-accent text-xs sm:flex-row sm:justify-between sm:px-8">
          <span>{m.footer_copyright()}</span>
          <a className="hover:underline" href={mailtoHref(props.contactEmail)}>
            {props.contactEmail}
          </a>
        </div>
        <p
          aria-hidden
          className="signal-rise mx-auto max-w-7xl overflow-hidden px-3 font-display text-[19vw] leading-[0.78] font-black tracking-[-0.07em] uppercase xl:text-[15rem]"
        >
          {m.app_name()}
        </p>
      </footer>
    </div>
  );
}
