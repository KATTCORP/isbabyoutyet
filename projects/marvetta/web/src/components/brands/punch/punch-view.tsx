import type { BrandViewProps } from "@/components/brands/content";
import {
  ordinal,
  points,
  sampleSessions,
  sessionAvailability,
  sessionCoach,
  sessionDay,
  sessionPrice,
} from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { PunchMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/** Ten holes on the card; the first seven are punched, the eighth is stamped. */
const holes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const PUNCHED = 7;
const STAMPED = 8;

/** Tilts for the three coupons, so they look dealt, not laid out. */
const couponTilts = ["-rotate-2", "rotate-1 sm:translate-y-5", "-rotate-1"] as const;

/** An SVG filter input: not copy, so kept out of the markup. */
const SOURCE_GRAPHIC = "SourceGraphic";

/** Rough ink for the rubber stamps: displaced edges, as if inked by hand. */
function StampInk() {
  return (
    <svg aria-hidden className="absolute size-0">
      <filter id="punch-ink">
        <feTurbulence baseFrequency="0.9" numOctaves="2" seed="4" type="fractalNoise" />
        <feDisplacementMap in={SOURCE_GRAPHIC} scale="3" />
      </filter>
    </svg>
  );
}

/** The ten-class card in the hero: holes punch in, then the stamp lands. */
function ClassCard() {
  return (
    <div className="punch-card-stack relative mx-auto w-full max-w-[29rem]">
      <div aria-hidden className="punch-card punch-card--behind" />
      <div className="punch-card punch-card--front">
        <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display text-xl leading-none tracking-tight uppercase sm:text-2xl">
              {m.punch_card_title()}
            </p>
            <p className="font-accent text-sm font-bold">
              {m.punch_card_number({ number: "0042" })}
            </p>
          </div>
          <p className="mt-1.5 font-accent text-xs sm:text-sm">{m.punch_valid()}</p>
          <p className="sr-only">{m.sample_booked()}</p>
          <ol aria-hidden className="punch-holes mt-5 grid grid-cols-5 gap-2.5 sm:gap-3">
            {holes.map((hole) => (
              <li
                className={`punch-hole ${hole <= PUNCHED ? "punch-hole--punched" : ""} ${hole === STAMPED ? "punch-hole--stamped" : ""}`}
                key={hole}
              >
                <span>{hole}</span>
                {hole === STAMPED ? (
                  <span className="punch-stamp punch-stamp--hero">{m.sample_booked()}</span>
                ) : null}
              </li>
            ))}
          </ol>
          <p className="mt-5 flex items-end gap-2 font-accent text-sm">
            <span>{m.punch_holder()}</span>
            <span className="punch-signature flex-1 border-b-2 border-dotted border-current pb-0.5 font-display text-lg leading-none tracking-tight">
              {m.punch_holder_you()}
            </span>
          </p>
        </div>
        <div className="punch-stub">
          <span>{m.punch_tear()}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Punch: the ten-class card every coach used to hand out, made the brand.
 * Butter-yellow card stock on a cobalt page, holes that punch in one by one,
 * and a rubber BOOKED! stamp that lands with a thud. The coupons, the week's
 * ledger and the contact button are all bits of the same card.
 */
export function PunchView(props: BrandViewProps) {
  return (
    <div className="punch relative isolate min-h-dvh overflow-x-clip">
      <StampInk />
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 pt-[env(safe-area-inset-top)] sm:px-8">
        <header className="flex h-20 items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <PunchMark className="punch-wiggle size-9 sm:size-10" />
            <span className="punch-wordmark font-display text-2xl tracking-tight sm:text-[1.9rem]">
              {m.app_name()}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            <LocaleButtons
              buttonClassName="punch-tab"
              className="flex items-center gap-1"
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
            />
            <ModeToggle />
          </div>
        </header>

        <main className="flex-1">
          <section className="grid items-center gap-14 pt-8 pb-16 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:pt-14 lg:pb-24">
            <div className="punch-rise">
              <p className="punch-label">{m.coming_soon()}</p>
              <h1 className="mt-6 font-display text-[clamp(2rem,8.4vw,5.1rem)] leading-[0.94] tracking-[-0.02em] text-balance">
                {m.pitch()}
              </h1>
              <p className="mt-6 max-w-xl text-lg/relaxed text-pretty opacity-90 sm:text-xl/relaxed">
                {m.intro()}
              </p>
              <p className="mt-5 font-accent text-sm text-(--punch-card)">{m.punch_aside()}</p>
            </div>
            <ClassCard />
          </section>

          <ul className="grid gap-8 pb-20 sm:grid-cols-3 sm:gap-6">
            {points.map((point, index) => (
              <li className={`punch-coupon ${couponTilts[index]}`} key={point.title()}>
                <span aria-hidden className="punch-coupon__hole" />
                <span aria-hidden className="punch-coupon__number">
                  {ordinal(index)}
                </span>
                <h2 className="mt-3 font-display text-xl leading-tight tracking-tight uppercase">
                  {point.title()}
                </h2>
                <p className="mt-2 text-[0.95rem]/relaxed">{point.body()}</p>
              </li>
            ))}
          </ul>
        </main>
      </div>

      <div aria-hidden className="punch-tape">
        <div className="punch-tape__run">
          {[0, 1].map((run) => (
            <span className="flex shrink-0 items-center" key={run}>
              {[0, 1, 2, 3].map((item) => (
                <span className="flex items-center" key={item}>
                  <span className="px-6">{m.sample_booked()}</span>
                  <span className="punch-tape__dot" />
                  <span className="px-6">{m.sample_booked_in()}</span>
                  <span className="punch-tape__dot" />
                  <span className="px-6">{m.sample_pay_with()}</span>
                  <span className="punch-tape__dot" />
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="punch-band">
        <section className="mx-auto grid w-full max-w-6xl items-start gap-12 px-5 pt-24 pb-20 sm:px-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          <figure className="punch-ledger">
            <figcaption className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b-[3px] border-(--punch-ink) px-5 pt-5 pb-4 sm:px-7">
              <span className="font-display text-2xl leading-none tracking-tight uppercase sm:text-3xl">
                {m.sample_label()}
              </span>
              <span className="font-accent text-sm">{m.sample_caption()}</span>
            </figcaption>
            <ul>
              {sampleSessions.map((session) => (
                <li
                  className={`punch-row ${session.spots === 0 ? "punch-row--full" : ""}`}
                  key={session.id}
                >
                  <span className="punch-row__day">
                    <span className="block font-display text-base leading-none uppercase">
                      {sessionDay(session)}
                    </span>
                    <span className="mt-1 block font-accent text-xs font-bold">{session.time}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-snug">{session.title()}</span>
                    <span className="block font-accent text-xs sm:text-sm">
                      {sessionCoach(session)} · {sessionAvailability(session)}
                    </span>
                  </span>
                  <span className="punch-row__price">{sessionPrice(session)}</span>
                  {session.spots === 0 ? (
                    <span aria-hidden className="punch-stamp punch-stamp--full">
                      {m.sample_full_stamp()}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="flex items-center justify-between gap-3 bg-(--punch-ink) px-5 py-3 font-accent text-sm text-(--punch-card) sm:px-7">
              <span>{m.sample_booked_in()}</span>
              <span>{m.sample_pay_with()}</span>
            </p>
          </figure>

          <div className="lg:pt-10">
            <p className="font-display text-[clamp(1.9rem,5vw,2.75rem)] leading-[1.02] tracking-tight text-balance">
              {m.contact_prompt()}
            </p>
            <a
              className="punch-button punch-button--ink mt-8"
              href={mailtoHref(props.contactEmail)}
            >
              {m.contact_cta()}
            </a>
            <p className="mt-5 font-accent text-sm opacity-90">{m.punch_promise()}</p>
          </div>
        </section>
      </div>

      <footer className="punch-footer">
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
