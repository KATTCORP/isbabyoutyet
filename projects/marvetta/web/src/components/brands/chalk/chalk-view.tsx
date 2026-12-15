import type { BrandViewProps, SampleSession } from "@/components/brands/content";
import {
  points,
  sampleSessions,
  sessionAvailability,
  sessionCoach,
  sessionPrice,
  weekdays,
} from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { ChalkMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/** Which chalk each class is written in, and each selling point's box. */
const sessionChalk = {
  bells: "chalk-ink--blue",
  mums: "chalk-ink--pink",
  pt: "chalk-ink--white",
  run: "chalk-ink--mint",
  yoga: "chalk-ink--yellow",
} as const satisfies Record<SampleSession["id"], string>;

const pointChalk = ["chalk-box--pink", "chalk-box--blue", "chalk-box--mint"] as const;

/** Weekdays Monday to Saturday: the board has no room for Sunday. */
const boardDays = weekdays.slice(0, 6);

/** SVG filter inputs: not copy, so kept out of the markup. */
const SOURCE_GRAPHIC = "SourceGraphic";
/** Turns noise into alpha: dark specks eat into the stroke like chalk dust. */
const DUST_MATRIX = "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45";

/**
 * Grain for everything drawn in chalk: noise eats into the strokes, and a
 * little displacement makes straight edges wobble like a hand-drawn line.
 */
function ChalkGrain() {
  return (
    <svg aria-hidden className="absolute size-0">
      <filter height="110%" id="chalk-grain" width="110%" x="-5%" y="-5%">
        <feTurbulence baseFrequency="0.95" numOctaves="2" result="noise" type="fractalNoise" />
        <feColorMatrix in="noise" result="dust" type="matrix" values={DUST_MATRIX} />
        <feComposite in={SOURCE_GRAPHIC} in2="dust" operator="in" result="grained" />
        <feTurbulence
          baseFrequency="0.03"
          numOctaves="1"
          result="wobble"
          seed="7"
          type="fractalNoise"
        />
        <feDisplacementMap in="grained" in2="wobble" scale="2.5" />
      </filter>
      <filter height="120%" id="chalk-rough" width="110%" x="-5%" y="-10%">
        <feTurbulence baseFrequency="0.6" numOctaves="2" seed="3" type="fractalNoise" />
        <feDisplacementMap in={SOURCE_GRAPHIC} scale="4" />
      </filter>
    </svg>
  );
}

/** Tally marks for spots left, in fives with a slash across. */
function Tally(props: { count: number }) {
  const groups = Array.from({ length: Math.ceil(props.count / 5) }, (_, group) =>
    Math.min(5, props.count - group * 5),
  );
  return (
    <span aria-hidden className="chalk-tally">
      {groups.map((size, group) => (
        <svg className="h-5 w-7" key={group} viewBox="0 0 28 20">
          {Array.from({ length: Math.min(size, 4) }, (_, line) => (
            <path d={`M${4 + line * 5} 2.5 ${3.4 + line * 5} 17.5`} key={line} />
          ))}
          {size === 5 ? <path d="M1 14 25 5" /> : null}
        </svg>
      ))}
    </span>
  );
}

/** One class on the board, in its coach's chalk. */
function BoardEntry(props: { session: SampleSession }) {
  const session = props.session;
  return (
    <div className={`chalk-entry ${sessionChalk[session.id]}`}>
      <p className="font-display text-2xl leading-none font-bold">{session.time}</p>
      <p className="mt-1.5 font-accent text-[1.6rem] leading-[1.05] font-bold">{session.title()}</p>
      <p className="mt-0.5 font-accent text-xl leading-tight">{sessionCoach(session)}</p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 font-accent text-xl leading-tight">
        {session.spots === 0 ? (
          <span className="chalk-circled">{sessionAvailability(session)}</span>
        ) : (
          <>
            {session.spots === null ? null : <Tally count={session.spots} />}
            <span>{sessionAvailability(session)}</span>
          </>
        )}
      </p>
      <p className="mt-1 font-accent text-xl leading-none opacity-80">{sessionPrice(session)}</p>
    </div>
  );
}

/** The week, chalked up in columns, Monday to Saturday. */
function Timetable() {
  return (
    <figure className="chalk-timetable">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="font-display text-3xl font-bold sm:text-4xl">{m.sample_label()}</span>
        <span className="font-accent text-2xl text-(--chalk-yellow)">{m.sample_caption()}</span>
      </figcaption>
      <ol className="chalk-days mt-6">
        {boardDays.map((day, index) => (
          <li className="chalk-day" key={day()}>
            <p className="font-display text-xl font-bold uppercase">{day()}</p>
            {sampleSessions.some((session) => session.day === index) ? (
              sampleSessions
                .filter((session) => session.day === index)
                .map((session) => <BoardEntry key={session.id} session={session} />)
            ) : (
              <p className="chalk-rest font-accent text-2xl text-(--chalk-blue)">
                {m.chalk_rest()}
              </p>
            )}
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** A whistle in chalk, with its lanyard looping off the edge. */
function WhistleDoodle() {
  return (
    <svg aria-hidden className="chalk-doodle chalk-draw w-full" viewBox="0 0 260 200">
      <path
        className="chalk-stroke--yellow"
        d="M60 120c0-30 24-52 54-52h86v34h-40v18c0 30-24 54-50 54s-50-24-50-54z"
      />
      <path className="chalk-stroke--yellow" d="M200 68v34" />
      <circle className="chalk-stroke--white" cx="110" cy="122" r="14" />
      <path className="chalk-stroke--pink" d="M64 104C30 90 18 52 40 30c20-20 52-8 60 20" />
      <path className="chalk-stroke--white" d="m214 40 18-14M220 58l26-4M214 82l20 12" />
    </svg>
  );
}

/**
 * Chalk: the board by the studio door. Everything is written on a slate in
 * a wooden frame: the pitch in sketchy capitals, the week as a timetable in
 * each coach's colour of chalk with tally marks for spots left, and a ledge
 * with chalk and an eraser at the bottom. Green slate in light mode, black
 * slate in dark.
 */
export function ChalkView(props: BrandViewProps) {
  return (
    <div className="chalk min-h-dvh px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-6 sm:pt-6 sm:pb-4">
      <ChalkGrain />
      <div className="chalk-frame mx-auto max-w-7xl">
        <div className="chalk-board">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-10">
            <header className="flex h-20 items-center justify-between gap-3">
              <span className="flex items-center gap-2.5">
                <ChalkMark className="size-9 shrink-0 sm:size-10" />
                <span className="chalk-wordmark font-display text-3xl font-bold sm:text-4xl">
                  {m.app_name()}
                </span>
              </span>
              <div className="flex items-center gap-1">
                <LocaleButtons
                  buttonClassName="chalk-tab"
                  className="flex items-center gap-1"
                  locale={props.locale}
                  onLocaleChange={props.onLocaleChange}
                />
                <ModeToggle />
              </div>
            </header>

            <main>
              <section className="grid items-center gap-6 pt-6 pb-12 lg:grid-cols-[1.6fr_1fr] lg:pt-12 lg:pb-16">
                <div>
                  <p className="chalk-write font-accent text-3xl font-bold text-(--chalk-pink)">
                    {m.coming_soon()}
                  </p>
                  <h1 className="chalk-write chalk-write--late mt-3 font-display text-[clamp(2.7rem,8.4vw,5.6rem)] leading-[0.98] font-bold text-balance">
                    {m.pitch()}
                  </h1>
                  <svg
                    aria-hidden
                    className="chalk-underline chalk-draw mt-3 h-5 w-64 sm:w-96"
                    viewBox="0 0 400 20"
                  >
                    <path className="chalk-stroke--yellow" d="M4 14C90 4 230 2 396 10" />
                    <path className="chalk-stroke--yellow" d="M40 18c90-8 200-9 320-5" />
                  </svg>
                  <p className="mt-6 max-w-2xl text-lg/relaxed text-pretty sm:text-xl/relaxed">
                    {m.intro()}
                  </p>
                </div>
                <div className="relative mx-auto w-56 sm:w-72 lg:w-full">
                  <WhistleDoodle />
                  <p className="chalk-dust absolute right-0 -bottom-2 rotate-[-6deg] font-accent text-3xl font-bold text-(--chalk-mint)">
                    {m.chalk_doodle()}
                  </p>
                </div>
              </section>

              <Timetable />

              <ul className="grid gap-6 py-14 sm:grid-cols-3 sm:py-20">
                {points.map((point, index) => (
                  <li className={`chalk-box ${pointChalk[index]}`} key={point.title()}>
                    <h2 className="font-display text-2xl leading-tight font-bold">
                      {point.title()}
                    </h2>
                    <p className="mt-2 text-base/relaxed opacity-90">{point.body()}</p>
                  </li>
                ))}
              </ul>

              <section className="grid items-end gap-8 pb-10 lg:grid-cols-[1.4fr_1fr]">
                <div>
                  <p className="font-display text-[clamp(2rem,5vw,3.1rem)] leading-tight font-bold text-balance">
                    {m.contact_prompt()}
                  </p>
                  <p className="chalk-dust mt-3 font-accent text-2xl text-(--chalk-blue)">
                    {m.chalk_note()}
                  </p>
                </div>
                <div className="flex flex-col items-start gap-3 lg:items-end">
                  <a className="chalk-button" href={mailtoHref(props.contactEmail)}>
                    {m.contact_cta()}
                  </a>
                  <p className="chalk-dust font-accent text-2xl">{m.chalk_sign()}</p>
                  <p className="chalk-dust font-accent text-xl text-(--chalk-pink)">
                    {m.chalk_ps()}
                  </p>
                </div>
              </section>
            </main>
          </div>
        </div>
        <div aria-hidden className="chalk-ledge">
          <span className="chalk-stick chalk-stick--white" />
          <span className="chalk-stick chalk-stick--pink" />
          <span className="chalk-stick chalk-stick--yellow" />
          <span className="chalk-eraser" />
        </div>
      </div>

      <footer className="chalk-footer mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 text-sm font-semibold sm:flex-row sm:justify-between sm:px-10">
        <span>{m.footer_copyright()}</span>
        <a className="underline-offset-4 hover:underline" href={mailtoHref(props.contactEmail)}>
          {props.contactEmail}
        </a>
      </footer>
    </div>
  );
}
