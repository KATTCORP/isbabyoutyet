import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { HejContact, HejFaq, HejFooter, HejTerms } from "@/components/designs/hej/hej-closing";
import { HejHero, HejMarquee } from "@/components/designs/hej/hej-hero";
import {
  HejAbout,
  HejBabies,
  HejBringAndVenue,
  HejCommunity,
  HejCourses,
  HejPersonalTraining,
  HejStatement,
  HejTraining,
} from "@/components/designs/hej/hej-sections";
import type { Locale } from "@/paraglide/runtime";

type HejViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * "Hej mamma!": a chunky board book for a tired new mum. Every section is
 * one full-bleed colour page (coral, butter, lilac, pink, cream) that slides
 * over the one before, with heavy, friendly sentence-case type, round photos
 * with an ink outline and an offset shadow, pill buttons that press down and
 * stickers at a slight angle. One marquee band moves; nothing else does.
 *
 * @internal Presentational; the `/designs/hej` route feeds it.
 */
export function HejView(props: HejViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="hej min-h-dvh overflow-x-clip">
      <main>
        <HejHero courses={props.courses} locale={props.locale} />
        <HejMarquee />
        <HejStatement />
        <HejCourses courses={props.courses} locale={props.locale} />
        <HejTraining />
        <HejBabies />
        <HejBringAndVenue venue={venue} />
        <HejAbout />
        <HejCommunity />
        <HejPersonalTraining />
        <HejFaq />
        <HejTerms />
        <HejContact />
      </main>
      <HejFooter />
    </div>
  );
}
