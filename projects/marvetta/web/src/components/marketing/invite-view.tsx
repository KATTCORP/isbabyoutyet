/**
 * `/invite`: sign-up is invite-only, so coaches ask here, by joining the
 * waitlist in the coach lane (the same `waitlist` row the coming-soon page
 * makes). Why it's invite-only and what happens next, beside the race bib.
 */
import { Link } from "@tanstack/react-router";

import { WaitlistCard } from "@/components/waitlist";
import type { WaitlistFormProps } from "@/components/waitlist";
import { m } from "@/paraglide/messages";

const NEXT_STEPS = [
  () => m.mk_invite_next_1(),
  () => m.mk_invite_next_2(),
  () => m.mk_invite_next_3(),
] as const;

/**
 * The invite page.
 *
 * @internal
 */
export function InviteView(props: { waitlist: WaitlistFormProps }) {
  return (
    <div className="mk-wash px-5 pt-14 pb-24 sm:px-8 sm:pt-20" id="waitlist">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16">
        <div className="flex flex-col gap-6">
          <span className="mk-eyebrow mk-rise">{m.mk_invite_eyebrow()}</span>
          <h1 className="mk-display mk-rise mk-rise-2 text-[clamp(3.2rem,9vw,6rem)]">
            {m.mk_invite_title()}
          </h1>
          <p className="mk-rise mk-rise-3 max-w-xl text-lg leading-relaxed text-mk-ink-muted sm:text-xl">
            {m.mk_invite_lead()}
          </p>
          <ol className="mk-rise mk-rise-4 mt-2 flex flex-col">
            {NEXT_STEPS.map((step, index) => (
              <li className="mk-split" key={step()}>
                <span className="mk-split__place">{index + 1}</span>
                <span className="leading-relaxed">{step()}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 font-mono text-sm">
            {m.mk_invite_have_code()}{" "}
            <Link className="font-bold underline decoration-2 underline-offset-4" to="/auth/signup">
              {m.create_account_link()}
            </Link>
          </p>
        </div>
        <WaitlistCard {...props.waitlist} />
      </div>
    </div>
  );
}
