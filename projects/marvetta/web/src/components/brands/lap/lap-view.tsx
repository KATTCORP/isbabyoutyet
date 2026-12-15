import type { BrandViewProps } from "@/components/brands/content";
import {
  points,
  sampleSessions,
  sessionAvailability,
  sessionCoach,
  sessionDay,
  sessionPrice,
} from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { LapMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/** Sixty ticks round the dial, every fifth one long. */
const ticks = Array.from({ length: 60 }, (_, index) => index);

type TickLine = { x1: number; x2: number; y1: number; y2: number };

/** A tick's end points on a dial of radius 100 centred on the origin. */
function tickLine(index: number): TickLine {
  const angle = (index / 60) * Math.PI * 2;
  const inner = index % 5 === 0 ? 80 : 88;
  return {
    x1: Math.sin(angle) * inner,
    x2: Math.sin(angle) * 94,
    y1: -Math.cos(angle) * inner,
    y2: -Math.cos(angle) * 94,
  };
}

/**
 * The stopwatch: the hand sweeps half the dial, filling it in tartan red,
 * while the readout counts up to 0:30 (a CSS counter, so no script).
 */
function Stopwatch() {
  return (
    <figure className="lap-watch relative mx-auto w-full max-w-[25rem]">
      <svg aria-hidden className="w-full overflow-visible" viewBox="-120 -150 240 270">
        <rect className="lap-watch__body" height="22" rx="6" width="44" x="-22" y="-148" />
        <rect className="lap-watch__body" height="20" width="16" x="-8" y="-128" />
        <rect
          className="lap-watch__body"
          height="14"
          rx="5"
          transform="rotate(40)"
          width="26"
          x="-13"
          y="-127"
        />
        <circle className="lap-watch__body" r="114" />
        <circle className="lap-watch__face" r="98" />
        <path className="lap-watch__sweep" d="M0 0V-98A98 98 0 0 1 0 98z" />
        <g className="lap-watch__ticks">
          {ticks.map((index) => (
            <line
              className={index % 5 === 0 ? "lap-watch__tick--long" : undefined}
              key={index}
              {...tickLine(index)}
            />
          ))}
        </g>
        <g className="lap-watch__hand">
          <path d="M0 18V-90" />
          <circle r="9" />
        </g>
      </svg>
      <figcaption className="lap-watch__readout">
        <span className="block font-accent text-[0.7rem] font-bold tracking-[0.2em] uppercase">
          {m.lap_clock_label()}
        </span>
        <span aria-hidden className="lap-count" />
      </figcaption>
      <p className="lap-bib">{m.lap_record()}</p>
    </figure>
  );
}

/**
 * Lap: booking in under 30 seconds, on the clock. Condensed italic caps
 * leaning into the run, a stopwatch that sweeps to 0:30, the three points as
 * lanes on a tartan track with motion lines racing down them, and the week
 * as a board of split times.
 */
export function LapView(props: BrandViewProps) {
  return (
    <div className="lap relative isolate min-h-dvh overflow-x-clip">
      <div className="mx-auto flex w-full max-w-6xl flex-col px-5 pt-[env(safe-area-inset-top)] sm:px-8">
        <header className="flex h-20 items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <LapMark className="size-9 shrink-0 sm:size-10" />
            <span className="lap-caps text-3xl sm:text-4xl">{m.app_name()}</span>
          </span>
          <div className="flex items-center gap-1.5">
            <LocaleButtons
              buttonClassName="lap-tab"
              className="flex items-center gap-1"
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
            />
            <ModeToggle />
          </div>
        </header>

        <section className="grid items-center gap-12 pt-6 pb-16 lg:grid-cols-[1.25fr_1fr] lg:pt-12 lg:pb-20">
          <div>
            <p className="flex items-center gap-3 font-accent text-sm font-bold tracking-[0.18em] uppercase">
              <span className="lap-pill">{m.coming_soon()}</span>
              <span>{m.lap_marks()}</span>
            </p>
            <h1 className="lap-caps lap-dash mt-6 text-[clamp(3.4rem,13vw,7.4rem)] leading-[0.84] text-balance">
              {m.pitch()}
            </h1>
            <p className="mt-7 max-w-xl text-lg/relaxed text-pretty sm:text-xl/relaxed">
              {m.intro()}
            </p>
          </div>
          <Stopwatch />
        </section>
      </div>

      <main>
        <ol className="lap-track">
          {points.map((point, index) => (
            <li className="lap-lane" key={point.title()}>
              <div className="mx-auto flex w-full max-w-6xl items-center gap-5 px-5 sm:gap-8 sm:px-8">
                <span aria-hidden className="lap-lane__number">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 py-6 sm:py-7">
                  <p className="font-accent text-[0.7rem] font-bold tracking-[0.2em] uppercase opacity-80">
                    {m.lap_lane({ number: String(index + 1) })}
                  </p>
                  <h2 className="lap-caps mt-1 text-[clamp(1.9rem,5vw,3rem)] leading-[0.9]">
                    {point.title()}
                  </h2>
                  <p className="mt-2 max-w-xl text-base/relaxed opacity-95">{point.body()}</p>
                </div>
              </div>
              <span aria-hidden className="lap-streak" />
            </li>
          ))}
          <li aria-hidden className="lap-finish">
            <span>{m.lap_finish()}</span>
          </li>
        </ol>

        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <section className="grid gap-12 py-20 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
            <figure className="lap-board">
              <figcaption className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 px-5 pt-5 pb-4 sm:px-6">
                <span className="lap-caps text-3xl sm:text-4xl">{m.lap_splits()}</span>
                <span className="font-accent text-xs font-bold tracking-[0.15em] uppercase">
                  {m.sample_caption()}
                </span>
              </figcaption>
              <ul>
                {sampleSessions.map((session, index) => (
                  <li
                    className={`lap-split ${session.spots === 0 ? "lap-split--full" : ""}`}
                    key={session.id}
                  >
                    <span className="lap-split__place">{index + 1}</span>
                    <span className="hidden w-28 shrink-0 font-accent text-base font-bold sm:block">
                      {sessionDay(session)} {session.time}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-accent text-xs font-bold sm:hidden">
                        {sessionDay(session)} {session.time}
                      </span>
                      <span className="block leading-tight font-bold">{session.title()}</span>
                      <span className="block text-sm opacity-75">
                        {sessionCoach(session)} · {sessionAvailability(session)}
                      </span>
                    </span>
                    <span className="lap-split__price">{sessionPrice(session)}</span>
                  </li>
                ))}
              </ul>
              <p className="lap-board__foot">
                <span>{m.sample_booked_in()}</span>
                <span>{m.sample_pay_with()}</span>
              </p>
            </figure>

            <div className="flex flex-col justify-center">
              <p className="lap-caps text-[clamp(2.4rem,6vw,3.6rem)] leading-[0.9] text-balance">
                {m.contact_prompt()}
              </p>
              <a className="lap-go mt-8" href={mailtoHref(props.contactEmail)}>
                <span aria-hidden className="lap-go__lines" />
                {m.contact_cta()}
              </a>
            </div>
          </section>
        </div>
      </main>

      <footer className="lap-footer">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-6 font-accent text-sm sm:flex-row sm:justify-between sm:px-8">
          <span>{m.footer_copyright()}</span>
          <a className="underline-offset-4 hover:underline" href={mailtoHref(props.contactEmail)}>
            {props.contactEmail}
          </a>
        </div>
      </footer>
    </div>
  );
}
