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
import { TodayMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/** The example week starts on the 14th; the pad's "today" is Tuesday. */
const FIRST_DATE = 14;
const TODAY_INDEX = 1;

/** Pins and tilts for the three pages on the wall. */
const pinnedPages = [
  "today-pinned--red -rotate-3",
  "today-pinned--mint rotate-2 sm:translate-y-6",
  "today-pinned--butter -rotate-1",
] as const;

/** A torn edge along the top of a page, as a clip-path. */
function TearEdge() {
  return <span aria-hidden className="today-tear" />;
}

/** The two rings the pad hangs from. */
function Rings() {
  return (
    <span aria-hidden className="today-rings">
      <span />
      <span />
    </span>
  );
}

/**
 * The tear-off pad: yesterday's page tears away on load, revealing today's,
 * which counts the seconds it takes to book. Fresh pages wait underneath.
 */
function Pad() {
  return (
    <div className="today-pad-wrap relative mx-auto w-full max-w-[24rem]">
      <div aria-hidden className="today-page today-page--under-2" />
      <div aria-hidden className="today-page today-page--under-1" />
      <div className="today-page today-page--today">
        <Rings />
        <p className="today-page__head">{m.coming_soon()}</p>
        <TearEdge />
        <p className="today-big">{m.today_number()}</p>
        <p className="-mt-2 text-center font-display text-xl font-bold tracking-tight sm:text-2xl">
          {m.today_number_caption()}
        </p>
        <p className="today-pencil mt-4 mb-6 rotate-[-4deg] text-center text-3xl">
          {m.sample_booked_in()}
        </p>
      </div>
      <div aria-hidden className="today-page today-page--torn">
        <Rings />
        <p className="today-page__head" />
      </div>
    </div>
  );
}

/** One class pencilled into its day. */
function Entry(props: { session: SampleSession }) {
  const session = props.session;
  const full = session.spots === 0;
  return (
    <div className={`today-entry ${full ? "today-entry--full" : ""}`}>
      <p className="font-display text-sm font-bold">{session.time}</p>
      <p className="today-pencil text-[1.6rem] leading-[1]">{session.title()}</p>
      <p className="mt-0.5 text-xs">
        {sessionCoach(session)} · {sessionPrice(session)}
      </p>
      <p className={`mt-1 text-xs font-bold ${full ? "today-pen" : ""}`}>
        {sessionAvailability(session)}
      </p>
    </div>
  );
}

/** The week at a glance: a desk pad with each coach's classes pencilled in. */
function WeekPad() {
  return (
    <figure className="today-week">
      <Rings />
      <figcaption className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 px-5 pt-8 pb-4 sm:px-7">
        <span className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          {m.today_week()}
        </span>
        <span className="today-pencil text-2xl">{m.sample_caption()}</span>
      </figcaption>
      <ol className="today-days">
        {weekdays.map((day, index) => {
          const sessions = sampleSessions.filter((session) => session.day === index);
          return (
            <li
              className={`today-day ${index === TODAY_INDEX ? "today-day--today" : ""} ${sessions.length === 0 ? "today-day--empty" : ""}`}
              key={day()}
            >
              <p className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold tracking-[0.12em] uppercase">{day()}</span>
                <span aria-hidden className="today-day__date">
                  {FIRST_DATE + index}
                </span>
              </p>
              {sessions.map((session) => (
                <Entry key={session.id} session={session} />
              ))}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

/**
 * Today: a tear-off calendar on the studio wall. Yesterday's page flutters
 * away and today's says how many seconds booking takes; the three points
 * are pages pinned to the wall, and the week is a desk pad with every
 * coach's classes pencilled in. Sky-blue wall by day, a lamp-lit wall at
 * night.
 */
export function TodayView(props: BrandViewProps) {
  return (
    <div className="today relative isolate min-h-dvh">
      <div className="mx-auto flex w-full max-w-6xl flex-col px-5 pt-[env(safe-area-inset-top)] sm:px-8">
        <header className="flex h-20 items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <TodayMark className="size-9 shrink-0 sm:size-10" />
            <span className="today-wordmark font-display text-[1.9rem] sm:text-4xl">
              {m.app_name()}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            <LocaleButtons
              buttonClassName="today-tab"
              className="flex items-center gap-1"
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
            />
            <ModeToggle />
          </div>
        </header>

        <main>
          <section className="grid items-center gap-14 pt-8 pb-20 lg:grid-cols-[1.25fr_1fr] lg:pt-14 lg:pb-24">
            <div className="today-rise">
              <h1 className="today-wordmark font-display text-[clamp(2.9rem,9vw,5.6rem)] leading-[0.92] text-balance">
                {m.pitch()}
              </h1>
              <p className="mt-7 max-w-xl text-lg/relaxed text-pretty sm:text-xl/relaxed">
                {m.intro()}
              </p>
            </div>
            <Pad />
          </section>

          <ul className="grid gap-10 pb-24 sm:grid-cols-3 sm:gap-6">
            {points.map((point, index) => (
              <li className={`today-pinned ${pinnedPages[index]}`} key={point.title()}>
                <span aria-hidden className="today-pin" />
                <p aria-hidden className="today-pinned__head">
                  {weekdays[index]?.()}
                </p>
                <div className="px-5 pt-4 pb-6">
                  <h2 className="font-display text-2xl leading-[1.05] font-extrabold tracking-tight">
                    {point.title()}
                  </h2>
                  <p className="mt-2 text-[0.95rem]/relaxed">{point.body()}</p>
                </div>
              </li>
            ))}
          </ul>

          <WeekPad />
          <section className="grid items-center gap-10 py-20 lg:grid-cols-[1fr_1.2fr]">
            <p className="today-pencil order-last text-4xl lg:order-none lg:text-right lg:text-5xl">
              {m.today_note()}
            </p>
            <div className="today-sticky mx-auto w-full max-w-md lg:mx-0">
              <span aria-hidden className="today-tape" />
              <p className="font-display text-[1.9rem] leading-[1.02] font-extrabold tracking-tight text-balance">
                {m.contact_prompt()}
              </p>
              <a className="today-button mt-6" href={mailtoHref(props.contactEmail)}>
                {m.contact_cta()}
              </a>
              <p className="today-pencil mt-4 text-2xl">{m.today_pencilled()}</p>
            </div>
          </section>
        </main>
      </div>

      <footer className="today-footer">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-6 text-sm font-semibold sm:flex-row sm:justify-between sm:px-8">
          <span>{m.footer_copyright()}</span>
          <a className="underline-offset-4 hover:underline" href={mailtoHref(props.contactEmail)}>
            {props.contactEmail}
          </a>
        </div>
      </footer>
    </div>
  );
}
