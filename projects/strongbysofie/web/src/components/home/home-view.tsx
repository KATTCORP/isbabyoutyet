import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";

import { NoirHeader } from "@/components/designs/noir/noir-header";
import { NoirHeroFrame } from "@/components/designs/noir/noir-hero";
import {
  NoirAbout,
  NoirFaq,
  NoirFooter,
  NoirNext,
  NoirTraining,
  NoirValues,
  NoirWays,
} from "@/components/designs/noir/noir-sections";
import { NoirIcon } from "@/components/designs/noir/noir-ui";
import { HomeCourses } from "@/components/home/home-courses";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

/** The page's own courses section, where its "book" links lead. */
const COURSES_HREF = "#courses";

type HomeViewProps = {
  readonly locale: Locale;
};

/**
 * The home page: the Noir design with nothing read from the backend. It
 * says what the courses are, when and where they run and what they cost,
 * and that you book by emailing Sofie or writing to her on Instagram.
 *
 * @internal Presentational; the `/` route feeds it.
 */
export function HomeView(props: HomeViewProps) {
  return (
    <div className="noir min-h-dvh overflow-x-clip">
      <NoirHeader hasCourses />
      <main>
        <NoirHeroFrame>
          <p className="mt-5 max-w-[26rem] text-(--noir-ash) lg:mt-7">{m.home_hero_book()}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a className="noir-button" href={MAILTO}>
              {m.home_cta_email()}
              <NoirIcon className="size-4" name="arrow" />
            </a>
            <a className="noir-button noir-button--line" href={INSTAGRAM_URL}>
              {m.home_cta_instagram()}
            </a>
          </div>
        </NoirHeroFrame>
        <NoirWays classLink={{ cta: m.design_noir_way_cta(), href: COURSES_HREF }} />
        <NoirValues />
        <HomeCourses locale={props.locale} venue={MALMO_MUAY_THAI} />
        <NoirTraining babies={m.home_babies_body()} venue={MALMO_MUAY_THAI} />
        <NoirAbout isDraft={false} />
        <NoirFaq />
        <NoirNext
          bookHref={COURSES_HREF}
          bookStep={m.home_step_book_body()}
          venue={MALMO_MUAY_THAI}
        />
      </main>
      <NoirFooter hasDesignsLink={false} />
    </div>
  );
}
