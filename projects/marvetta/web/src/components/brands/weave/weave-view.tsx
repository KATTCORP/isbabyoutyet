import type { BrandViewProps, SampleSession } from "@/components/brands/content";
import {
  points,
  sampleSessions,
  sessionAvailability,
  sessionCoach,
  sessionDay,
  sessionPrice,
} from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { WeaveMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/** The swatch is nine threads each way; warps cycle through these colours. */
const warpColors = [
  "weave-thread--saffron",
  "weave-thread--clay",
  "weave-thread--sage",
  "weave-thread--indigo",
  "weave-thread--blush",
] as const;
const THREADS = 9;
const PITCH = 40;
const WIDTH = 30;
const threads = Array.from({ length: THREADS }, (_, index) => index);

/** Where thread `index` starts, centred in its pitch. */
function threadStart(index: number) {
  return index * PITCH + (PITCH - WIDTH) / 2;
}

/**
 * A plain-weave swatch that weaves itself: the warp drops in, then each row
 * of weft slides across, over one warp and under the next, and a fringe
 * hangs below.
 */
function Swatch() {
  return (
    <svg aria-hidden className="weave-swatch w-full overflow-visible" viewBox="-10 -10 380 430">
      <g className="weave-fringe">
        {threads.map((column) => (
          <rect
            className={warpColors[column % warpColors.length]}
            height={34 + (column % 3) * 9}
            key={column}
            rx="3"
            width={WIDTH / 3}
            x={threadStart(column) + WIDTH / 3}
            y={THREADS * PITCH - 6}
          />
        ))}
      </g>
      <g className="weave-weft">
        {threads.map((row) => (
          <rect
            className="weave-thread--weft"
            height={WIDTH}
            key={row}
            rx="4"
            width={THREADS * PITCH}
            x="0"
            y={threadStart(row)}
          />
        ))}
      </g>
      <g className="weave-warp">
        {threads.map((column) => (
          <rect
            className={warpColors[column % warpColors.length]}
            height={THREADS * PITCH}
            key={column}
            rx="4"
            width={WIDTH}
            x={threadStart(column)}
            y="0"
          />
        ))}
      </g>
      {threads.map((row) => (
        <g className="weave-row" key={row}>
          {threads
            .filter((column) => (column + row) % 2 === 0)
            .map((column) => (
              <rect
                className="weave-thread--weft"
                height={WIDTH}
                key={column}
                rx="4"
                width={PITCH + 2}
                x={column * PITCH - 1}
                y={threadStart(row)}
              />
            ))}
        </g>
      ))}
    </svg>
  );
}

/** Three coaches' pages, each in its own colourway, to show what "branded" means. */
const colourways = [
  { className: "weave-way--clay", session: "mums" },
  { className: "weave-way--sage", session: "yoga" },
  { className: "weave-way--indigo", session: "run" },
] as const satisfies ReadonlyArray<{ className: string; session: SampleSession["id"] }>;

function CoachCard(props: { className: string; session: SampleSession }) {
  const session = props.session;
  return (
    <li className={`weave-coach ${props.className}`}>
      <span aria-hidden className="weave-coach__band" />
      <div className="p-5 sm:p-6">
        <p className="text-sm font-semibold tracking-[0.14em] uppercase opacity-70">
          {sessionCoach(session)}
        </p>
        <p className="mt-2 font-display text-2xl leading-tight">{session.title()}</p>
        <p className="mt-3 text-sm">
          {sessionDay(session)} {session.time} · {sessionAvailability(session)}
        </p>
        <p className="mt-5 flex items-center justify-between gap-3">
          <span className="font-display text-xl">{sessionPrice(session)}</span>
          <span className="weave-coach__book">
            {session.spots === 0 ? m.sample_full_stamp() : m.sample_book()}
          </span>
        </p>
      </div>
    </li>
  );
}

/**
 * Weave: the premium direction. A handwoven studio mat in indigo, saffron,
 * clay and sage on cotton: a swatch that weaves itself in the hero, woven
 * edges on every card, and coaches' pages in their own colourways, with
 * Marvetta as the thread underneath. Calm, warm and crafted, so a coach
 * trusts it with their own brand.
 */
export function WeaveView(props: BrandViewProps) {
  return (
    <div className="weave relative isolate min-h-dvh overflow-x-clip">
      <div aria-hidden className="weave-selvedge" />
      <div className="mx-auto flex w-full max-w-6xl flex-col px-5 pt-[env(safe-area-inset-top)] sm:px-8">
        <header className="flex h-20 items-center justify-between gap-3 sm:h-24">
          <span className="flex items-center gap-3">
            <WeaveMark className="size-9 shrink-0 sm:size-10" />
            <span className="font-display text-[1.7rem] tracking-[-0.01em] sm:text-3xl">
              {m.app_name()}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            <LocaleButtons
              buttonClassName="weave-tab"
              className="flex items-center gap-1"
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
            />
            <ModeToggle />
          </div>
        </header>

        <section className="grid items-center gap-12 pt-8 pb-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-16 lg:pb-28">
          <div className="weave-rise">
            <p className="flex flex-wrap items-center gap-3 text-sm font-semibold tracking-[0.16em] uppercase">
              <span className="weave-pill">{m.coming_soon()}</span>
              <span className="text-(--weave-clay)">{m.weave_kicker()}</span>
            </p>
            <h1 className="mt-7 font-display text-[clamp(2.75rem,7.2vw,5.4rem)] leading-[1.02] tracking-[-0.02em] text-balance">
              {m.pitch()}
            </h1>
            <p className="mt-7 max-w-xl text-lg/relaxed text-pretty opacity-85 sm:text-xl/relaxed">
              {m.intro()}
            </p>
          </div>
          <div className="relative mx-auto w-full max-w-[26rem]">
            <Swatch />
            <p className="weave-label">
              <span className="font-display text-lg">{m.app_name()}</span>
              <span className="block text-xs tracking-[0.1em] uppercase">{m.weave_thread()}</span>
            </p>
          </div>
        </section>

        <ul className="grid gap-5 pb-24 sm:grid-cols-3 sm:gap-6">
          {points.map((point, index) => (
            <li className="weave-card" key={point.title()}>
              <span aria-hidden className={`weave-card__edge weave-card__edge--${index + 1}`} />
              <div className="p-6 sm:p-7">
                <h2 className="font-display text-2xl leading-tight">{point.title()}</h2>
                <p className="mt-3 text-base/relaxed opacity-80">{point.body()}</p>
              </div>
            </li>
          ))}
        </ul>

        <section className="grid gap-10 pb-24 lg:grid-cols-[1fr_2fr] lg:items-center">
          <div>
            <h2 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] text-balance">
              {m.weave_colourway()}
            </h2>
            <p className="mt-4 max-w-md text-base/relaxed opacity-80">{m.weave_colourway_note()}</p>
            <p className="mt-4 text-sm font-semibold tracking-[0.14em] text-(--weave-clay) uppercase">
              {m.sample_booked_in()} · {m.sample_pay_with()}
            </p>
          </div>
          <ul aria-label={m.sample_label()} className="grid gap-5 sm:grid-cols-3">
            {colourways.map((way) => {
              const session = sampleSessions.find((candidate) => candidate.id === way.session);
              return session === undefined ? null : (
                <CoachCard className={way.className} key={way.session} session={session} />
              );
            })}
          </ul>
        </section>
      </div>

      <div className="weave-band">
        <div aria-hidden className="weave-selvedge" />
        <section className="mx-auto flex w-full max-w-6xl flex-col items-start gap-8 px-5 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-24">
          <p className="max-w-2xl font-display text-[clamp(2rem,5vw,3.4rem)] leading-[1.05] text-balance">
            {m.contact_prompt()}
          </p>
          <a className="weave-button" href={mailtoHref(props.contactEmail)}>
            {m.contact_cta()}
          </a>
        </section>
        <footer className="mx-auto flex w-full max-w-6xl flex-col gap-1 border-t border-current/15 px-5 py-6 text-sm sm:flex-row sm:justify-between sm:px-8">
          <span>{m.footer_copyright()}</span>
          <a className="underline-offset-4 hover:underline" href={mailtoHref(props.contactEmail)}>
            {props.contactEmail}
          </a>
        </footer>
      </div>
    </div>
  );
}
