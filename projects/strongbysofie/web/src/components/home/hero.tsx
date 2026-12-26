import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { cn } from "@workspace/ui/lib/utils";

import { OneLine } from "@/components/one-line";
import { BookLink } from "@/components/book-link";
import { ReelVideo } from "@/components/reel-video";
import { BUTTON, CAPS, LineIcon, Logo, PendingArrow, TEXT_LINK } from "@/components/site-ui";
import {
  courseDaysShort,
  courseStartShort,
  isSingleClass,
  localized,
  lowestPrice,
  priceLabel,
  singleClassDaysShort,
} from "@/lib/course-format";
import { reels } from "@/lib/photos";
import type { QuickBook } from "@/lib/quick-book";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type HeroProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

type QuickRowProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** When it runs and what it costs: a round by its days and start, a single class by its date. */
function quickRowFacts(course: PublicCourse, locale: Locale) {
  const price = lowestPrice(course);
  const from = price === null ? null : priceLabel(price, locale);
  if (isSingleClass(course)) {
    return [singleClassDaysShort(course, locale), from].filter((part) => part !== null);
  }
  return [
    courseDaysShort(course, locale),
    m.course_starts({ date: courseStartShort(course, locale) }),
    from === null ? null : m.quick_book_from_price({ price: from }),
  ].filter((part) => part !== null);
}

/**
 * The "Boka" at the end of a row: a blush tab with an ink edge and a hard
 * ink shadow, like the card's, pressed flat (and a deeper blush) the moment
 * the row is tapped and while the form loads. Its right margin is the
 * shadow's width, so tab and shadow end at the row's edge and the pressed
 * tab lands flush with it. Reduced motion keeps the shadow change but not
 * the move. In the dark theme the card's blush is a dusky rose, so the tab
 * takes the pressable blush (`bg-primary`) instead.
 */
const GO =
  "mr-[0.1875rem] inline-flex min-h-9 shrink-0 items-center gap-[0.4rem] border-2 border-ink bg-blush px-[0.75rem] text-[0.75rem] font-semibold tracking-[0.16em] text-ink uppercase shadow-[0.1875rem_0.1875rem_0_var(--color-ink)] transition-colors duration-150 ease-[ease] group-hover:bg-blush-deep group-active:bg-blush-deep group-active:shadow-none group-active:transition-none group-data-pending:bg-blush-deep group-data-pending:shadow-none motion-safe:group-active:translate-x-[0.1875rem] motion-safe:group-active:translate-y-[0.1875rem] motion-safe:group-data-pending:translate-x-[0.1875rem] motion-safe:group-data-pending:translate-y-[0.1875rem] theme-dark:bg-primary theme-dark:text-primary-foreground theme-dark:group-hover:bg-primary-hover theme-dark:group-active:bg-primary-hover theme-dark:group-data-pending:bg-primary-hover";

/**
 * One open round: its name, when it runs and what it costs, and "Boka" at
 * the end of the line. The whole row goes straight to the course's booking
 * form. Pressed, the row shades and "Boka" is pushed flat; while the form
 * loads it stays pressed and its arrow turns into a spinner.
 */
function QuickRow(props: QuickRowProps) {
  const facts = quickRowFacts(props.course, props.locale);
  return (
    <BookLink
      ariaLabel={null}
      // Rules only between the rows: the card is the frame.
      className="group flex min-h-[3.875rem] cursor-pointer touch-manipulation items-center justify-between gap-[0.9rem] py-[0.45rem] select-none [-webkit-tap-highlight-color:transparent] max-sm:min-h-[3.25rem] max-sm:py-[0.4rem] active:bg-ink/6 data-pending:cursor-progress data-pending:bg-ink/6 [li+li>&]:border-t [li+li>&]:border-border"
      course={props.course}
    >
      <span className="min-w-0">
        {/* On the narrowest phones a long course name still gets one line. */}
        <span className="block text-[0.9375rem] leading-[1.3] font-semibold tracking-[0.12em] uppercase max-sm:text-[0.875rem] max-sm:tracking-[0.1em] max-[23.5rem]:text-[0.8125rem] max-[23.5rem]:tracking-[0.09em]">
          {localized(props.course.title, props.locale)}
        </span>
        <span className="mt-[0.1rem] block text-[0.9375rem] leading-[1.35] text-muted-foreground max-sm:text-[0.875rem]">
          {/* A line may break between two days, so a long list of them still fits. */}
          <OneLine keep={facts.flatMap((fact) => fact.split(" & "))} text={facts.join(" · ")} />
        </span>
      </span>
      <span className={GO}>
        {m.course_book()}
        <PendingArrow />
      </span>
    </BookLink>
  );
}

function QuickBookList(props: HeroProps) {
  return (
    <nav aria-label={m.quick_book_label()}>
      {/* "Öppet för bokning" as a blush tab stuck on the card's top edge. */}
      <p
        aria-hidden="true"
        className={cn(
          CAPS,
          "-mt-8 mb-1 -ml-[0.4rem] w-fit -rotate-2 border-2 border-ink bg-blush px-[0.65rem] py-[0.2rem] font-semibold text-ink theme-dark:bg-primary theme-dark:text-primary-foreground",
        )}
      >
        {m.quick_book_label()}
      </p>
      <ul>
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <QuickRow course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a
          className={cn(CAPS, TEXT_LINK, "mt-3 inline-flex min-h-11 items-center")}
          href="#courses"
        >
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

type HeroFrameProps = {
  /** What goes under the line: the way to book. */
  readonly children: ReactNode;
};

/**
 * The first screen: Sofie's clip from a mammaträning class fills it, bright
 * and nearly as shot, and over it the logo (the page's only one up here: the
 * header has none), one line in wide capitals on a blush strip, and the way
 * to book on a cream card. Only the strip of clip behind the logo is shaded.
 */
export function HeroFrame(props: HeroFrameProps) {
  return (
    <section
      // Room for the header row above, and a strip of the mat below.
      className="hero relative isolate flex min-h-svh flex-col overflow-clip px-5 pt-[3.75rem] pb-10 sm:px-8 sm:pt-20 sm:pb-14 lg:min-h-[min(100svh,60rem)] lg:justify-center lg:px-10 lg:pt-[5.5rem] lg:pb-[4.5rem]"
      id="top"
    >
      <ReelVideo
        className="hero-reel absolute inset-0 -z-1 bg-blush [&_img]:object-[50%_55%] [&_video]:object-[50%_55%] [&_video]:filter-[saturate(1.08)_sepia(0.07)_brightness(1.03)] lg:[&_video]:object-[50%_52%]"
        reel={reels.mammatraning}
      />
      <div className="hero-copy flex w-full flex-1 flex-col lg:mx-auto lg:max-w-[76rem] lg:flex-[0_1_auto]">
        <Logo className="hero-logo block w-full max-w-[24rem] drop-shadow-[0_2px_10px_rgb(32_19_17/0.45)] lg:max-w-[29rem]" />
        {/* The line on a blush strip, set a little askew like tape: legible over any frame. */}
        <h1 className="mt-4 max-w-[21rem] origin-left -rotate-[1.5deg] text-[0.9375rem] leading-[1.95] font-semibold tracking-[0.13em] uppercase sm:max-w-[30rem] sm:text-[1.125rem] lg:mt-[1.4rem]">
          <span className="bg-blush px-[0.55em] py-[0.3em] text-ink box-decoration-clone">
            {m.home_hero_title()}
          </span>
        </h1>
        {/* The way to book: a cream card at the bottom of the screen, under the group. */}
        <div className="surface-cream mt-auto mr-[0.3125rem] max-w-[27rem] border-2 border-ink px-4 pt-[1.1rem] pb-[0.85rem] shadow-[0.3125rem_0.3125rem_0_var(--color-ink)] sm:px-[1.4rem] sm:pt-5 sm:pb-4 lg:mt-8">
          {props.children}
        </div>
      </div>
    </section>
  );
}

/** The first screen with courses from the backend: every round you can book, each a link. */
export function Hero(props: HeroProps) {
  return (
    <HeroFrame>
      {props.listed.courses.length === 0 ? (
        <a className={BUTTON} href="#courses">
          {m.home_hero_cta()}
          <LineIcon className="size-4" name="arrow" />
        </a>
      ) : (
        <QuickBookList listed={props.listed} locale={props.locale} />
      )}
    </HeroFrame>
  );
}
