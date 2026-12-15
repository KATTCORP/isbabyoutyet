import type { BrandViewProps } from "@/components/brands/content";
import {
  points,
  sampleSessions,
  sessionAvailability,
  sessionPrice,
} from "@/components/brands/content";
import { LocaleButtons } from "@/components/brands/locale-buttons";
import { BloomMark } from "@/components/brands/marks";
import { mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

/** Sticker colours and tilts for the three selling points. */
const stickers = [
  "bg-accent text-accent-foreground -rotate-2",
  "bg-highlight text-highlight-foreground rotate-1 sm:translate-y-6",
  "bg-primary text-primary-foreground -rotate-1",
] as const;

/** Soft shapes drifting behind the hero. */
function Blobs() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -top-10 -z-10 dark:opacity-40 mx-auto h-[38rem] w-full max-w-6xl"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 1200 600"
    >
      <path
        className="bloom-drift fill-accent/45"
        d="M180 120c90-60 230-30 260 70s-40 190-150 200S60 330 70 240s20-80 110-120z"
      />
      <path
        className="bloom-drift fill-highlight/45 [animation-delay:-4s]"
        d="M930 60c110 0 200 80 190 180s-120 150-220 120-150-110-120-190 40-110 150-110z"
      />
      <circle
        className="bloom-drift fill-primary/25 [animation-delay:-8s]"
        cx="820"
        cy="470"
        r="70"
      />
    </svg>
  );
}

/**
 * Bloom: playful and friendly. Rounded Bricolage, stickers in tomato, lilac
 * and sunshine, and shapes that drift: welcoming for communities like new
 * mums, without looking like a toy.
 */
export function BloomView(props: BrandViewProps) {
  return (
    <div className="relative isolate mx-auto flex min-h-dvh w-full max-w-6xl flex-col overflow-x-clip px-5 pt-[env(safe-area-inset-top)] sm:px-8">
      <header className="flex h-20 items-center justify-between gap-4">
        <span className="flex items-center gap-2">
          <BloomMark className="bloom-spin size-8 sm:size-10" />
          <span className="font-display text-2xl font-extrabold tracking-[-0.04em] lowercase sm:text-3xl">
            {m.app_name()}
          </span>
        </span>
        <div className="flex items-center gap-2">
          <LocaleButtons
            buttonClassName="rounded-full border-2 border-transparent px-2 py-1 text-sm sm:px-3 font-semibold aria-pressed:border-foreground aria-pressed:bg-card"
            className="flex items-center gap-1"
            locale={props.locale}
            onLocaleChange={props.onLocaleChange}
          />
          <ModeToggle />
        </div>
      </header>

      <main className="relative flex-1 py-12 sm:py-20">
        <Blobs />
        <div className="bloom-pop mx-auto max-w-4xl text-center">
          <p className="inline-block -rotate-3 rounded-full border-2 border-foreground bg-card px-4 py-1.5 text-sm font-bold shadow-[3px_3px_0_var(--foreground)]">
            {m.coming_soon()}
          </p>
          <h1 className="mt-8 font-display text-5xl leading-[0.98] font-extrabold tracking-[-0.045em] text-balance [font-stretch:80%] sm:text-7xl">
            {m.pitch()}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-pretty text-muted-foreground sm:text-xl">
            {m.intro()}
          </p>
          <p className="mt-4 text-base font-semibold text-primary">{m.bloom_hello()}</p>
        </div>

        <ul className="mt-16 grid gap-6 sm:grid-cols-3">
          {points.map((point, index) => (
            <li
              className={`bloom-wiggle rounded-[var(--radius)] border-2 border-foreground p-6 shadow-[5px_5px_0_var(--foreground)] ${stickers[index]}`}
              key={point.title()}
            >
              <h2 className="font-display text-2xl leading-tight font-extrabold tracking-tight">
                {point.title()}
              </h2>
              <p className="mt-2 text-sm/relaxed opacity-90">{point.body()}</p>
            </li>
          ))}
        </ul>

        <div className="mt-20 grid items-center gap-10 lg:grid-cols-2">
          <figure className="mx-auto w-full max-w-sm rounded-[calc(var(--radius)*1.5)] border-2 border-foreground bg-card p-5 shadow-[6px_6px_0_var(--accent)]">
            <figcaption className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              {m.sample_label()}
            </figcaption>
            <p className="mt-1 font-display text-2xl font-extrabold tracking-tight">
              {m.sample_studio()}
            </p>
            <ul className="mt-4 grid gap-2.5">
              {sampleSessions.map((session) => (
                <li
                  className="flex items-center gap-3 rounded-[var(--radius)] bg-muted px-4 py-3"
                  key={session.id}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{session.title()}</span>
                    <span className="block text-xs text-muted-foreground">
                      {session.time()} · {sessionAvailability(session)}
                    </span>
                  </span>
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold whitespace-nowrap text-primary-foreground">
                    {sessionPrice(session)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-center text-sm font-semibold">{m.sample_booked_in()}</p>
          </figure>

          <div className="text-center lg:text-left">
            <p className="font-display text-3xl font-extrabold tracking-tight">
              {m.contact_prompt()}
            </p>
            <a
              className="mt-6 inline-flex h-14 items-center rounded-full border-2 border-foreground bg-primary px-8 text-lg font-bold text-primary-foreground shadow-[4px_4px_0_var(--foreground)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_var(--foreground)]"
              href={mailtoHref(props.contactEmail)}
            >
              {m.contact_cta()}
            </a>
          </div>
        </div>
      </main>

      <footer className="flex flex-col gap-1 py-8 text-sm font-medium text-muted-foreground sm:flex-row sm:justify-between">
        <span>{m.footer_copyright()}</span>
        <a className="hover:text-foreground" href={mailtoHref(props.contactEmail)}>
          {props.contactEmail}
        </a>
      </footer>
    </div>
  );
}
