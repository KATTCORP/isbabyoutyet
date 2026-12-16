import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { LocaleButtons } from "@/components/locale-buttons";
import type { EarlyAccessStatus } from "@/lib/early-access";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { ModeToggle } from "@workspace/ui/components/mode-toggle";

type EarlyAccessViewProps = {
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  /** What the last post did (`?status=`), or `null` on a first visit. Only `wrong`, `unavailable` and `locked` show. */
  status: EarlyAccessStatus | null;
  /** This browser has a valid early-access cookie, as the server saw it. */
  unlocked: boolean;
};

/** "Lock again": posts, so no link or prefetch can clear the cookie by accident. */
function LockForm() {
  return (
    <form action="/early-access" method="post">
      <input name="intent" type="hidden" value="lock" />
      <button className="early-access__lock" type="submit">
        {m.early_access_lock()}
      </button>
    </form>
  );
}

function CodeForm(props: { status: EarlyAccessStatus | null }) {
  const problem =
    props.status === "wrong"
      ? m.early_access_wrong()
      : props.status === "unavailable"
        ? m.early_access_unavailable()
        : null;
  return (
    <form action="/early-access" className="grid gap-5" method="post">
      {props.status === "locked" ? (
        <p className="early-access__note" role="status">
          {m.early_access_locked()}
        </p>
      ) : null}
      <div className="grid gap-2">
        <label className="start-card__label" htmlFor="early-access-code">
          {m.early_access_code_label()}
        </label>
        <input
          aria-describedby={problem ? "early-access-problem" : undefined}
          aria-invalid={problem !== null}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="start-card__input early-access__code"
          id="early-access-code"
          maxLength={200}
          name="code"
          required
          spellCheck={false}
          type="password"
        />
        {problem ? (
          <span className="start-card__error" id="early-access-problem" role="alert">
            {problem}
          </span>
        ) : null}
      </div>
      <button className="start-button justify-self-start" type="submit">
        {m.early_access_submit()}
        <span aria-hidden className="start-button__arrow">
          →
        </span>
      </button>
    </form>
  );
}

function Unlocked() {
  return (
    <div className="grid justify-items-start gap-5" role="status">
      <p className="start-stamp">{m.early_access_eyebrow()}</p>
      <h2 className="font-display text-[clamp(2.6rem,8vw,4rem)] leading-[0.9]">
        {m.early_access_unlocked_title()}
      </h2>
      <p className="text-lg/relaxed">{m.early_access_unlocked_body()}</p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <a className="start-button" href="/">
          {m.early_access_go()}
          <span aria-hidden className="start-button__arrow">
            →
          </span>
        </a>
        <LockForm />
      </div>
    </div>
  );
}

/**
 * `/early-access`: an unlisted page where someone with the invite code lets
 * this browser past the launch gate. Both forms post natively, so there is no
 * script in the way and the code never lands in the address bar.
 */
export function EarlyAccessView(props: EarlyAccessViewProps) {
  return (
    <div className="early-access min-h-dvh">
      <div className="mx-auto flex w-full max-w-3xl flex-col px-5 pt-[env(safe-area-inset-top)] pb-16 sm:px-8">
        <header className="flex h-20 items-center justify-between gap-3">
          <Link className="flex items-center gap-2.5" to="/">
            <Logo className="size-9 shrink-0" />
            <span className="font-display text-3xl">{m.app_name()}</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <LocaleButtons
              buttonClassName="locale-tab"
              className="flex items-center gap-1"
              locale={props.locale}
              onLocaleChange={props.onLocaleChange}
            />
            <ModeToggle />
          </div>
        </header>

        <main className="mt-8 sm:mt-14">
          <p className="flex items-center gap-3 font-mono text-sm font-bold tracking-[0.18em] uppercase">
            <span className="chip">{m.early_access_eyebrow()}</span>
          </p>
          <h1 className="font-display sprint-in mt-6 text-[clamp(3.2rem,12vw,6.4rem)] leading-[0.84] text-balance">
            {m.early_access_title()}
          </h1>
          <p className="mt-6 max-w-xl text-lg/relaxed">{m.early_access_intro()}</p>

          <div aria-hidden className="early-access__line" />

          <div className="start-card">
            {props.unlocked ? <Unlocked /> : <CodeForm status={props.status} />}
          </div>

          <p className="mt-12 font-mono text-sm">
            {m.early_access_no_code()}{" "}
            <Link
              className="font-bold underline decoration-2 underline-offset-4"
              hash="waitlist"
              to="/"
            >
              {m.early_access_waitlist()}
            </Link>
          </p>
        </main>
      </div>
    </div>
  );
}
