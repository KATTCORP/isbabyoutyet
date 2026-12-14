import type { CourseKind, CourseVenue, PublicCourse } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { MapsLink, NestIcon } from "@/components/designs/nest/nest-ui";
import type { NestIconName } from "@/components/designs/nest/nest-ui";
import { courseKindLabel, lowestPrice, priceLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NestFirstTimeProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
  readonly venue: CourseVenue;
};

type KindPrice = {
  readonly amountSek: number;
  readonly kind: CourseKind;
};

/** The cheapest bookable way into each kind of course, for "från 960 kr" chips. */
function lowestPriceByKind(courses: ReadonlyArray<PublicCourse>): ReadonlyArray<KindPrice> {
  const lowest = new Map<CourseKind, number>();
  for (const course of courses) {
    const price = course.status === "closed" ? null : lowestPrice(course);
    const current = lowest.get(course.kind);
    if (price !== null && (current === undefined || price < current)) {
      lowest.set(course.kind, price);
    }
  }
  return Array.from(lowest, (entry): KindPrice => ({ amountSek: entry[1], kind: entry[0] }));
}

const bringItems = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<() => string>;

type StepProps = {
  readonly answer: string;
  readonly children: ReactNode;
  readonly icon: NestIconName;
  readonly number: number;
  readonly question: string;
};

function Step(props: StepProps) {
  return (
    <li className="relative flex flex-col rounded-[2rem] bg-(--nest-card) p-6 shadow-[0_1px_0_var(--nest-oat)] sm:p-7">
      <div className="flex items-center justify-between">
        <span className="flex size-14 items-center justify-center rounded-full bg-(--nest-sage-soft) text-(--nest-forest)">
          <NestIcon className="size-7" name={props.icon} />
        </span>
        <span
          aria-hidden="true"
          className="flex size-9 items-center justify-center rounded-full border-[1.5px] border-(--nest-eucalyptus) text-sm font-semibold text-(--nest-forest)"
        >
          {props.number}
        </span>
      </div>
      <h3 className="nest-heading mt-5 text-[1.45rem]">{props.question}</h3>
      <p className="mt-2 text-lg font-semibold text-(--nest-forest)">{props.answer}</p>
      <div className="mt-2 grow text-(--nest-muted)">{props.children}</div>
    </li>
  );
}

/**
 * "First time?": what a new mum actually worries about, answered in the
 * order she worries about it, before she ever sees a price list.
 */
export function NestFirstTime(props: NestFirstTimeProps) {
  const prices = lowestPriceByKind(props.courses);
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28" id="first-time">
      <div className="mx-auto max-w-2xl text-center">
        <p className="nest-kicker">{m.design_nest_first_kicker()}</p>
        <h2 className="nest-heading mt-4 text-[clamp(2.1rem,6vw,3.4rem)]">
          {m.design_nest_first_title()}
        </h2>
        <p className="mt-5 text-lg text-(--nest-muted)">{m.design_nest_first_intro()}</p>
      </div>

      <ol className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Step
          answer={m.design_nest_step_baby_a()}
          icon="baby"
          number={1}
          question={m.design_nest_step_baby_q()}
        >
          <p>{m.design_nest_step_baby_body()}</p>
        </Step>

        <Step
          answer={m.design_nest_step_adapted_a()}
          icon="heart"
          number={2}
          question={m.design_nest_step_adapted_q()}
        >
          <p>{m.design_nest_step_adapted_body()}</p>
        </Step>

        <Step
          answer={m.design_nest_step_bring_a()}
          icon="bag"
          number={3}
          question={m.design_nest_step_bring_q()}
        >
          <p>{m.bring_intro()}</p>
          <ul className="mt-3 grid gap-1.5 text-(--nest-ink)">
            {bringItems.map((item) => (
              <li className="flex items-start gap-2.5" key={item()}>
                <NestIcon className="mt-1 size-4 shrink-0 text-(--nest-forest)" name="check" />
                {item()}
              </li>
            ))}
          </ul>
        </Step>

        <Step
          answer={m.design_nest_step_venue_a()}
          icon="pin"
          number={4}
          question={m.design_nest_step_venue_q()}
        >
          <p>{m.design_nest_step_venue_body()}</p>
          <MapsLink className="mt-4 rounded-2xl text-(--nest-ink)" venue={props.venue} />
        </Step>

        <Step
          answer={m.design_nest_step_cost_a()}
          icon="tag"
          number={5}
          question={m.design_nest_step_cost_q()}
        >
          <p>{m.design_nest_step_cost_body()}</p>
          {prices.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {prices.map((price) => (
                <li
                  className="rounded-full bg-(--nest-peach-soft) px-3.5 py-1.5 text-[0.95rem] font-medium text-(--nest-ink)"
                  key={price.kind}
                >
                  {m.design_nest_price_from({
                    kind: courseKindLabel(price.kind),
                    price: priceLabel(price.amountSek, props.locale),
                  })}
                </li>
              ))}
            </ul>
          ) : null}
        </Step>

        <Step
          answer={m.design_nest_step_book_a()}
          icon="calendar"
          number={6}
          question={m.design_nest_step_book_q()}
        >
          <p>{m.design_nest_step_book_body()}</p>
          <a
            className="nest-lift mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-(--nest-forest) px-5 font-semibold text-(--nest-card) hover:bg-(--nest-forest-deep)"
            href="#courses"
          >
            {m.design_nest_step_book_cta()}
            <NestIcon className="size-5" name="arrow" />
          </a>
        </Step>
      </ol>
    </section>
  );
}
