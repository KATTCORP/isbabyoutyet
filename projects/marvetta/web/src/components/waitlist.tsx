import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { WaitlistPath, WaitlistStatus } from "@/lib/waitlist-form";
import { WAITLIST_LIMITS } from "@marvetta/backend/src/waitlist";
import type { WaitlistRole } from "@marvetta/backend/src/waitlist";
import { m } from "@/paraglide/messages";

export type WaitlistFormProps = {
  /** The page the form posts to (its own). */
  action: WaitlistPath;
  /** The lane picked to begin with. */
  defaultRole: WaitlistRole;
  /** Called with the form's fields instead of the browser's own post. */
  onSubmit: (form: FormData) => void;
  /** A submit from the enhanced form is on its way. */
  pending: boolean;
  /** The last submit's outcome (from `?waitlist=`), or `null` before any. */
  status: WaitlistStatus | null;
};

type Lane = {
  hint: () => string;
  label: () => string;
  value: WaitlistRole;
};

const lanes = [
  {
    hint: () => m.waitlist_role_coach_hint(),
    label: () => m.waitlist_role_coach(),
    value: "coach",
  },
  {
    hint: () => m.waitlist_role_client_hint(),
    label: () => m.waitlist_role_client(),
    value: "client",
  },
] as const satisfies ReadonlyArray<Lane>;

function FieldError(props: { children: ReactNode; id: string }) {
  return (
    <p className="start-card__error" id={props.id} role="alert">
      {props.children}
    </p>
  );
}

/** The entry form: which lane, email and city, plus a honeypot people never see. */
function WaitlistForm(props: WaitlistFormProps) {
  const emailInvalid = props.status === "invalidEmail";
  const cityInvalid = props.status === "invalidCity";
  return (
    <form
      action={props.action}
      className="start-card__form"
      method="post"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        props.onSubmit(new FormData(event.currentTarget));
      }}
    >
      <fieldset className="start-lanes">
        <legend className="start-card__label">{m.waitlist_role_legend()}</legend>
        {lanes.map((lane, index) => (
          <label className="start-lane" key={lane.value}>
            <input
              className="sr-only"
              defaultChecked={lane.value === props.defaultRole}
              name="role"
              type="radio"
              value={lane.value}
            />
            <span aria-hidden className="start-lane__number">
              {index + 1}
            </span>
            <span className="min-w-0">
              <span className="font-display block text-2xl sm:text-3xl">{lane.label()}</span>
              <span className="block text-sm opacity-80">{lane.hint()}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid content-start gap-1.5">
          <label className="start-card__label" htmlFor="waitlist-email">
            {m.waitlist_email_label()}
          </label>
          <input
            aria-describedby={emailInvalid ? "waitlist-email-error" : undefined}
            aria-invalid={emailInvalid}
            autoComplete="email"
            className="start-card__input"
            id="waitlist-email"
            inputMode="email"
            maxLength={WAITLIST_LIMITS.email}
            name="email"
            required
            type="email"
          />
          {emailInvalid ? (
            <FieldError id="waitlist-email-error">{m.waitlist_error_email()}</FieldError>
          ) : null}
        </div>
        <div className="grid content-start gap-1.5">
          <label className="start-card__label" htmlFor="waitlist-city">
            {m.waitlist_city_label()}
          </label>
          <input
            aria-describedby={cityInvalid ? "waitlist-city-error" : "waitlist-city-hint"}
            aria-invalid={cityInvalid}
            autoComplete="address-level2"
            className="start-card__input"
            id="waitlist-city"
            maxLength={WAITLIST_LIMITS.city}
            name="city"
            placeholder={m.waitlist_city_placeholder()}
            required
            type="text"
          />
          {cityInvalid ? (
            <FieldError id="waitlist-city-error">{m.waitlist_error_city()}</FieldError>
          ) : (
            <span className="text-sm opacity-75" id="waitlist-city-hint">
              {m.waitlist_city_hint()}
            </span>
          )}
        </div>
      </div>

      {/* The honeypot: off-screen and skipped by keyboard and autofill, so only bots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          {m.waitlist_website_label()}
          <input autoComplete="off" name="website" tabIndex={-1} type="text" />
        </label>
      </div>

      {props.status === "failed" ? (
        <p className="start-card__banner" role="alert">
          {m.waitlist_error_failed()}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          aria-busy={props.pending}
          className="start-button"
          disabled={props.pending}
          type="submit"
        >
          {props.pending ? m.waitlist_submitting() : m.waitlist_submit()}
          <span aria-hidden className="start-button__arrow">
            →
          </span>
        </button>
        <p className="max-w-xs text-xs leading-relaxed opacity-75">{m.waitlist_privacy()}</p>
      </div>
    </form>
  );
}

/** After a join: the entry, stamped onto the start list. */
function WaitlistJoined(props: { action: WaitlistPath; status: "joined" | "alreadyJoined" }) {
  const joined = props.status === "joined";
  return (
    <div className="start-card__done" role="status">
      <p className="start-stamp">{m.waitlist_bib_label()}</p>
      <h3 className="font-display text-[clamp(2.4rem,7vw,3.8rem)] leading-[0.9]">
        {joined ? m.waitlist_joined_title() : m.waitlist_already_title()}
      </h3>
      <p className="max-w-md text-lg/relaxed">
        {joined ? m.waitlist_joined_body() : m.waitlist_already_body()}
      </p>
      <Link className="start-card__again" hash="waitlist" resetScroll={false} to={props.action}>
        {m.waitlist_again()}
      </Link>
    </div>
  );
}

/** The race bib: the entry form, or the stamped entry once joined. */
export function WaitlistCard(props: WaitlistFormProps) {
  return (
    <div className="start-card">
      {props.status === "joined" || props.status === "alreadyJoined" ? (
        <WaitlistJoined action={props.action} status={props.status} />
      ) : (
        <WaitlistForm {...props} />
      )}
    </div>
  );
}

/**
 * The start list: the waitlist, as a race entry. A dark
 * starting straight with chalk lines and starting blocks, the form on a
 * pinned race bib. The form posts to `/` natively, so it works before (or
 * without) JavaScript; once hydrated the page posts it itself.
 */
export function WaitlistSection(props: WaitlistFormProps) {
  return (
    <section aria-labelledby="waitlist-title" className="start-line" id="waitlist">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1.35fr] lg:items-start lg:gap-14">
        <div className="relative">
          <p className="font-mono text-sm font-bold tracking-[0.18em] text-lime uppercase">
            {m.waitlist_eyebrow()}
          </p>
          <h2
            className="font-display mt-4 text-[clamp(3rem,10vw,5.6rem)] leading-[0.84] text-balance"
            id="waitlist-title"
          >
            {m.waitlist_title()}
          </h2>
          <p className="mt-6 max-w-md text-lg/relaxed opacity-90">{m.waitlist_intro()}</p>
          <div aria-hidden className="start-blocks">
            <span />
            <span />
          </div>
        </div>
        <WaitlistCard {...props} />
      </div>
    </section>
  );
}
