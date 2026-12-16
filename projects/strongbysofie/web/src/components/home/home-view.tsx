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
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

/** Where "Läs mer" on a class card leads while the page has no course list. */
const TRAINING_HREF = "#training";

/**
 * The home page: the Noir design with nothing read from the backend. It
 * says what the training is and who Sofie is, and that you book by emailing
 * her or writing to her on Instagram. It doesn't list courses, days or
 * prices yet.
 *
 * @internal Presentational; the `/` route feeds it.
 */
export function HomeView() {
  return (
    <div className="noir min-h-dvh overflow-x-clip">
      <NoirHeader hasCourses={false} />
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
        <NoirWays classLink={{ cta: m.home_way_cta(), href: TRAINING_HREF }} />
        <NoirValues />
        <NoirTraining babies={m.home_babies_body()} venue={MALMO_MUAY_THAI} />
        <NoirAbout isDraft={false} />
        <NoirFaq />
        <NoirNext bookHref={MAILTO} bookStep={m.home_step_book_body()} venue={MALMO_MUAY_THAI} />
      </main>
      <NoirFooter hasDesignsLink={false} />
    </div>
  );
}
