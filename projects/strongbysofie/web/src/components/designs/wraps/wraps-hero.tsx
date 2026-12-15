import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { WrapsQuickBook } from "@/components/designs/wraps/wraps-quick-book";
import { HeroWrapBehind, HeroWrapFront } from "@/components/designs/wraps/wraps-ribbon";
import { TabHook, WrapsPhoto } from "@/components/designs/wraps/wraps-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { photos } from "@/lib/photos";
import { quickBook } from "@/lib/quick-book";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** How wide the hero photo is shown, so the browser fetches that size and no larger. */
const HERO_PHOTO_SIZES = "(min-width: 64rem) 23rem, 52vw";

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const navItems = [
  { id: "courses", label: m.nav_courses },
  { id: "training", label: m.nav_training },
  { id: "about", label: m.nav_about },
  { id: "faq", label: m.nav_faq },
  { id: "contact", label: m.nav_contact },
] as const satisfies ReadonlyArray<NavItem>;

export function WrapsHeader() {
  return (
    <header className="relative z-40 mx-auto max-w-6xl px-6 pt-1 sm:px-8 sm:pt-5">
      <div className="flex items-center justify-between gap-3">
        <a className="wraps-display rounded-lg py-2 text-[1.7rem] text-(--wr-plum)" href="#top">
          {m.app_name()}
        </a>
        <div className="flex items-center gap-1">
          <nav aria-label={m.design_wraps_nav_label()} className="wraps-nav hidden lg:block">
            <ul className="flex">
              {navItems.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>{item.label()}</a>
                </li>
              ))}
            </ul>
          </nav>
          <Link
            className="hidden min-h-11 items-center rounded-lg px-3 text-base font-semibold text-(--wr-muted) hover:text-(--wr-berry) sm:inline-flex"
            to="/designs"
          >
            {m.design_wraps_back()}
          </Link>
          <LocaleSwitcher />
        </div>
      </div>
      {/* On a phone the anchors are one swipeable row under the wordmark. */}
      <nav aria-label={m.design_wraps_nav_label()} className="wraps-nav lg:hidden">
        <ul className="-mx-6 flex overflow-x-auto px-3.5 text-base sm:-mx-8 sm:px-5.5">
          {navItems.map((item) => (
            <li className="shrink-0" key={item.id}>
              <a href={`#${item.id}`}>{item.label()}</a>
            </li>
          ))}
          <li className="shrink-0 sm:hidden">
            <Link className="text-(--wr-muted)" to="/designs">
              {m.design_wraps_back()}
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}

type WrapsHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * Her caption as the headline, and a mum with dumbbells and hand wraps, her
 * toddler looking up at her, wrapped by the ribbon: it starts at its thumb
 * loop, goes behind the photo, comes over the corner and hangs down under
 * the crossing bands below. The photo is tall, so it stays a portrait: on a
 * phone it takes the left of the column and the label sits beside it. The
 * courses she can book come next: pinned over the foot of the photo on a
 * phone, under the headline on a wide screen. The paragraph waits until
 * after them.
 */
export function WrapsHero(props: WrapsHeroProps) {
  const listed = quickBook(props.courses);
  const hasList = listed.courses.length > 0;
  return (
    <section className="wraps-hero relative" id="top">
      <div
        className={`wraps-hero__grid mx-auto max-w-6xl px-6 pt-1 pb-20 sm:px-8 sm:pt-4 lg:pt-20 lg:pb-14 ${hasList ? "wraps-hero__grid--quick" : ""}`}
      >
        <div className="relative z-30 lg:self-end">
          <p className="text-base leading-tight font-semibold text-(--wr-plum) sm:text-xl">
            {m.design_wraps_hero_kicker()}
          </p>
          <h1 className="wraps-display wraps-h1 mt-1.5 lg:mt-4">{m.hero_title()}</h1>
        </div>

        <div className="wraps-hero__photo relative">
          <HeroWrapBehind />
          <WrapsPhoto
            className="wraps-photo--pebble relative z-10 aspect-[3/4] shadow-[0_30px_50px_-34px_rgb(74_19_56/0.6)] lg:aspect-[2/3] [&_img]:object-[50%_28%] lg:[&_img]:object-[50%_12%]"
            eager={HERO_PHOTO_SIZES}
            photo={photos.weightsToddler}
          />
          <HeroWrapFront />
          <p className="wraps-label wraps-band wraps-band--paper wraps-hero__label">
            {m.design_wraps_hero_babies()}
          </p>
        </div>

        {hasList ? (
          <div className="wraps-hero__quick relative z-30">
            <WrapsQuickBook listed={listed} locale={props.locale} />
          </div>
        ) : null}

        <div className="relative z-30 mt-6 lg:mt-7 lg:self-start">
          <p className="wraps-measure lg:text-xl">{m.hero_body()}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-5">
            {hasList ? null : (
              <a className="wraps-tab" href="#courses">
                {m.hero_cta()}
                <TabHook />
              </a>
            )}
            <a className="wraps-link inline-flex min-h-11 items-center" href="#training">
              {m.hero_cta_secondary()}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

type Phrase = () => string;

const promises = [
  m.design_wraps_promise_babies,
  m.design_wraps_promise_come,
  m.design_wraps_promise_beginner,
  m.design_wraps_promise_adapted,
] as const satisfies ReadonlyArray<Phrase>;

/** The second band starts halfway through, so a phone shows all four between them. */
const secondBand = [...promises.slice(2), ...promises.slice(0, 2)];

/**
 * What she wants to hear first, printed on the wrap where it crosses itself,
 * the way it does over the back of a hand. The second band repeats the first
 * for the eye only.
 */
export function WrapsPromises() {
  return (
    <div className="wraps-crisscross overflow-x-clip">
      <div className="wraps-band">
        <ul aria-label={m.design_wraps_promises_label()} className="wraps-display wraps-promises">
          {promises.map((promise) => (
            <li key={promise()}>{promise()}</li>
          ))}
        </ul>
      </div>
      <div aria-hidden="true" className="wraps-band">
        <ul className="wraps-display wraps-promises">
          {secondBand.map((promise) => (
            <li key={promise()}>{promise()}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
