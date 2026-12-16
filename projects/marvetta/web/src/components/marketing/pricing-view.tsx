/**
 * `/pricing`: no monthly fee, a fee per paid booking once online payments
 * launch, founding coaches free, and a calculator whose inputs live in the
 * URL. DRAFT copy: the owner confirms the numbers before launch.
 */
import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useId } from "react";

import { ClosingCta } from "@/components/marketing/landing-view";
import { PageHeader, Section, SectionIntro } from "@/components/marketing/marketing-ui";
import { formatMoney } from "@/lib/format";
import {
  CALCULATOR_LIMITS,
  calculatorEstimate,
  MARVETTA_FEE_BASIS_POINTS,
  percentOf,
  STRIPE_CARD_FEE,
} from "@/lib/pricing";
import type { CalculatorInput } from "@/lib/pricing";
import { m } from "@/paraglide/messages";

const CURRENCY = "SEK";

function kronor(ore: number): string {
  return formatMoney({ currency: CURRENCY, ore });
}

/** A fee taken off: "−720 kr", or plain "0 kr" for nothing. */
function minus(ore: number): string {
  return kronor(ore === 0 ? 0 : -ore);
}

const INCLUDED = [
  () => m.mk_included_page(),
  () => m.mk_included_themes(),
  () => m.mk_included_offerings(),
  () => m.mk_included_booking(),
  () => m.mk_included_waitlists(),
  () => m.mk_included_cancellations(),
  () => m.mk_included_clients(),
  () => m.mk_included_calendar(),
  () => m.mk_included_languages(),
  () => m.mk_included_support(),
] as const;

function Plan(props: {
  badge: string | null;
  body: string;
  highlight: boolean;
  name: string;
  price: string;
  unit: string;
}) {
  return (
    <li
      className={cn(
        "mk-reveal flex flex-col gap-4 rounded-mk-xl border p-8",
        props.highlight
          ? "mk-night border-transparent shadow-mk-device"
          : "border-mk-line bg-mk-paper-raised",
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="mk-eyebrow opacity-80">{props.name}</span>
        {props.badge ? (
          <span className="rounded-full bg-mk-track px-2.5 py-0.5 text-xs font-semibold text-mk-on-track">
            {props.badge}
          </span>
        ) : null}
      </span>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="mk-display text-6xl">{props.price}</span>
        <span className={props.highlight ? "text-mk-on-night-muted" : "text-mk-ink-muted"}>
          {props.unit}
        </span>
      </span>
      <p
        className={cn(
          "leading-relaxed",
          props.highlight ? "text-mk-on-night-muted" : "text-mk-ink-muted",
        )}
      >
        {props.body}
      </p>
    </li>
  );
}

function Calculator(props: {
  calculator: CalculatorInput;
  onCalculatorChange: (next: CalculatorInput) => void;
}) {
  const id = useId();
  const input = props.calculator;
  const estimate = calculatorEstimate(input);
  const fee = percentOf(input.founding ? 0 : MARVETTA_FEE_BASIS_POINTS);
  const fieldClass =
    "h-12 w-full rounded-mk border border-mk-line bg-mk-paper-raised px-4 text-lg tabular-nums text-mk-ink outline-none focus-visible:border-mk-track focus-visible:ring-2 focus-visible:ring-mk-track/30";
  return (
    <div className="grid overflow-hidden rounded-mk-xl border border-mk-line bg-mk-paper-raised lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form
        aria-label={m.mk_calc_label()}
        className="flex flex-col gap-6 p-8 sm:p-10"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <div className="flex flex-col gap-2">
          <label className="font-semibold" htmlFor={`${id}-price`}>
            {m.mk_calc_price()}
          </label>
          <input
            aria-describedby={`${id}-price-hint`}
            className={fieldClass}
            defaultValue={input.priceKr}
            id={`${id}-price`}
            inputMode="numeric"
            max={CALCULATOR_LIMITS.priceKr}
            min={0}
            name="price"
            onChange={(event) => {
              props.onCalculatorChange({
                ...input,
                priceKr: event.currentTarget.valueAsNumber || 0,
              });
            }}
            type="number"
          />
          <p className="text-sm text-mk-ink-muted" id={`${id}-price-hint`}>
            {m.mk_calc_price_hint()}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-semibold" htmlFor={`${id}-bookings`}>
            {m.mk_calc_bookings()}
          </label>
          <input
            aria-describedby={`${id}-bookings-hint`}
            className={fieldClass}
            defaultValue={input.bookings}
            id={`${id}-bookings`}
            inputMode="numeric"
            max={CALCULATOR_LIMITS.bookings}
            min={0}
            name="bookings"
            onChange={(event) => {
              props.onCalculatorChange({
                ...input,
                bookings: event.currentTarget.valueAsNumber || 0,
              });
            }}
            type="number"
          />
          <p className="text-sm text-mk-ink-muted" id={`${id}-bookings-hint`}>
            {m.mk_calc_bookings_hint()}
          </p>
        </div>
        <label className="flex items-start gap-3" htmlFor={`${id}-founding`}>
          <input
            className="mt-1 size-4 accent-mk-track"
            defaultChecked={input.founding}
            id={`${id}-founding`}
            name="founding"
            onChange={(event) => {
              props.onCalculatorChange({ ...input, founding: event.currentTarget.checked });
            }}
            type="checkbox"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">{m.mk_calc_founding()}</span>
            <span className="text-sm text-mk-ink-muted">{m.mk_calc_founding_hint()}</span>
          </span>
        </label>
      </form>
      <div aria-live="polite" className="mk-night flex flex-col gap-5 p-8 sm:p-10">
        <span className="mk-eyebrow text-mk-on-night-muted">{m.mk_calc_result_title()}</span>
        <dl className="flex flex-col divide-y divide-mk-on-night/15">
          <div className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-mk-on-night-muted">{m.mk_calc_gross()}</dt>
            <dd className="font-semibold tabular-nums">{kronor(estimate.grossOre)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-mk-on-night-muted">{m.mk_calc_marvetta_fee({ fee })}</dt>
            <dd className="font-semibold tabular-nums">{minus(estimate.marvettaFeeOre)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-mk-on-night-muted">{m.mk_calc_stripe_fee()}</dt>
            <dd className="font-semibold tabular-nums">{minus(estimate.stripeFeeOre)}</dd>
          </div>
        </dl>
        <div className="mt-auto flex flex-col gap-1">
          <span className="text-mk-on-night-muted">{m.mk_calc_net()}</span>
          <output
            className="mk-display text-5xl tabular-nums sm:text-6xl"
            htmlFor={`${id}-price ${id}-bookings ${id}-founding`}
          >
            {kronor(estimate.netOre)}
          </output>
        </div>
        <p className="text-xs leading-relaxed text-mk-on-night-muted">
          {m.mk_calc_stripe_note({
            fixed: kronor(STRIPE_CARD_FEE.fixedOre),
            percent: percentOf(STRIPE_CARD_FEE.basisPoints),
          })}
        </p>
      </div>
    </div>
  );
}

/**
 * The pricing page.
 *
 * @internal
 */
export function PricingView(props: {
  calculator: CalculatorInput;
  onCalculatorChange: (next: CalculatorInput) => void;
}) {
  const fee = percentOf(MARVETTA_FEE_BASIS_POINTS);
  return (
    <>
      <PageHeader
        eyebrow={m.mk_pricing_eyebrow()}
        lead={m.mk_pricing_lead({ fee })}
        title={m.mk_pricing_title()}
      >
        {null}
      </PageHeader>

      <Section className="pt-4 sm:pt-6" id={undefined} labelledBy={undefined}>
        <ul className="grid gap-5 lg:grid-cols-3">
          <Plan
            badge={null}
            body={m.mk_plan_today_body()}
            highlight={false}
            name={m.mk_plan_today_name()}
            price={m.mk_plan_today_price()}
            unit={m.mk_plan_today_unit()}
          />
          <Plan
            badge={m.mk_coming_soon()}
            body={m.mk_plan_payments_body()}
            highlight={true}
            name={m.mk_plan_payments_name()}
            price={m.mk_pricing_percent({ fee })}
            unit={m.mk_pricing_per_booking()}
          />
          <Plan
            badge={null}
            body={m.mk_plan_founding_body()}
            highlight={false}
            name={m.mk_plan_founding_name()}
            price={m.mk_pricing_percent({ fee: 0 })}
            unit={m.mk_plan_founding_unit()}
          />
        </ul>
      </Section>

      <Section className="pt-0 sm:pt-0" id="calculator" labelledBy="calculator-title">
        <SectionIntro
          eyebrow={m.mk_calc_eyebrow()}
          id="calculator-title"
          lead={m.mk_calc_lead()}
          title={m.mk_calc_title()}
        />
        <div className="mt-10">
          <Calculator calculator={props.calculator} onCalculatorChange={props.onCalculatorChange} />
        </div>
      </Section>

      <Section className="pt-0 sm:pt-0" id="included" labelledBy="included-title">
        <SectionIntro
          eyebrow={m.mk_included_eyebrow()}
          id="included-title"
          lead={m.mk_included_lead()}
          title={m.mk_included_title()}
        />
        <ul className="mt-10 grid gap-x-10 gap-y-4 sm:grid-cols-2">
          {INCLUDED.map((item) => (
            <li className="flex items-start gap-3 border-b border-mk-line pb-4" key={item()}>
              <CheckIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-mk-track" />
              <span className="leading-relaxed">{item()}</span>
            </li>
          ))}
        </ul>
      </Section>

      <ClosingCta />
    </>
  );
}
