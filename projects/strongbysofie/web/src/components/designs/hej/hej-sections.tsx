import type { CourseVenue, PublicCourse } from "@strongbysofie/backend/src/courses";

import { HejCourseCard } from "@/components/designs/hej/hej-course-card";
import { bookableFirst } from "@/components/designs/hej/hej-format";
import { HejPhoto } from "@/components/designs/hej/hej-ui";
import { ReelVideo } from "@/components/reel-video";
import { googleMapsUrl } from "@/lib/maps";
import { photos, reels } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

/** Page two, straight under the marquee: what her body has done, said as big as it deserves, beside a mum with dumbbells whose toddler looks up at her. */
export function HejStatement() {
  return (
    <section className="bg-(--hej-cream) pt-16 pb-[calc(4.5rem+var(--hej-page-radius))] lg:pt-28 lg:pb-[calc(7rem+var(--hej-page-radius))]">
      <div className="hej-wrap grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
        <h2 className="hej-display hej-statement lg:col-span-8">{m.tagline_body()}</h2>
        <div className="mx-auto w-[min(70%,18rem)] lg:col-span-4 lg:w-full lg:max-w-xs">
          <HejPhoto
            className="hej-shape--arch aspect-[2/3] rotate-3 [--hej-shadow:var(--hej-coral)]"
            eager={false}
            imgClassName="object-[50%_62%]"
            photo={photos.weightsToddler}
          />
        </div>
      </div>
    </section>
  );
}

type HejCoursesProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

export function HejCourses(props: HejCoursesProps) {
  return (
    <section className="hej-page scroll-mt-0 bg-(--hej-lilac)" id="courses">
      <div className="hej-wrap">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          <h2 className="hej-display hej-h2 lg:col-span-7">{m.courses_title()}</h2>
          {props.courses.length === 0 ? null : (
            <p className="hej-copy font-[550] lg:col-span-5 lg:pb-2">{m.courses_intro()}</p>
          )}
        </div>
        {props.courses.length === 0 ? (
          <div className="mt-12 max-w-2xl rounded-[2.5rem] border-[length:var(--hej-line)] border-(--hej-ink) bg-(--hej-cream) p-7 shadow-[8px_9px_0_0_var(--hej-ink)] sm:p-10">
            <p className="hej-display text-[clamp(1.9rem,7vw,2.75rem)] leading-[1.02]">
              {m.courses_empty()}
            </p>
            <a
              className="hej-btn hej-btn--arrow mt-7"
              href={INSTAGRAM_URL}
              rel="noopener noreferrer"
              target="_blank"
            >
              {m.design_hej_handle({ handle: INSTAGRAM_HANDLE })}
            </a>
          </div>
        ) : (
          <ul className="mt-14 grid items-start gap-x-8 gap-y-14 md:grid-cols-2 xl:grid-cols-3">
            {bookableFirst(props.courses).map((course) => (
              <li key={course.id}>
                <HejCourseCard course={course} locale={props.locale} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

type Pillar = {
  readonly body: () => string;
  readonly title: () => string;
};

const pillars = [
  { body: m.pillar_technique_body, title: m.pillar_technique },
  { body: m.pillar_strength_body, title: m.pillar_strength },
  { body: m.pillar_cardio_body, title: m.pillar_cardio },
  { body: m.pillar_mobility_body, title: m.pillar_mobility },
] as const satisfies ReadonlyArray<Pillar>;

/**
 * The training on butter. Beside the words, Sofie's own clip from a mums'
 * class as one big sticker, labelled "this is what a class looks like", with
 * a kick stuck on its corner. Then the four parts as counted tiles.
 */
export function HejTraining() {
  return (
    <section className="hej-page bg-(--hej-butter)" id="training">
      <div className="hej-wrap">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <h2 className="hej-display hej-h2">{m.training_title()}</h2>
            <p className="hej-copy mt-7">{m.training_body()}</p>
            <p className="mt-6 max-w-[32ch] text-[clamp(1.35rem,5.2vw,1.75rem)] leading-[1.25] font-[750] [font-stretch:88%]">
              {m.training_goal()}
            </p>
          </div>
          <div className="lg:col-span-6">
            <div className="hej-reel">
              <ReelVideo
                className="hej-shape hej-shape--soft box-content aspect-[9/16] w-[calc(100%-2*var(--hej-line))] [--hej-shadow:var(--hej-lilac)]"
                reel={reels.mammatraning}
              />
              <p className="hej-sticker hej-reel__label [--hej-sticker:var(--hej-pink)]">
                {m.design_hej_reel_sticker()}
              </p>
              <HejPhoto
                className="hej-shape--soft hej-reel__kick aspect-square [--hej-drop:6px] [--hej-shadow:var(--hej-coral)]"
                eager={false}
                imgClassName="object-[50%_45%]"
                photo={photos.bodyKick}
              />
            </div>
          </div>
        </div>

        <h3 className="hej-display mt-20 text-[clamp(2.25rem,8.5vw,4rem)] lg:mt-28">
          {m.design_hej_pillars_title()}
        </h3>
        <ol className="hej-pillars mt-8 lg:mt-10">
          {pillars.map((pillar) => (
            <li className="hej-pillar" key={pillar.title()}>
              <div>
                <h4 className="hej-display">{pillar.title()}</h4>
                <p>{pillar.body()}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Babies welcome, on pink: a mum crawling beside her baby, pad work over a baby on the mat, and the answer to "can I bring my baby?". */
export function HejBabies() {
  return (
    <section className="hej-page bg-(--hej-pink)">
      <div className="hej-wrap grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <div className="relative mx-auto w-[min(88%,30rem)] lg:w-full lg:max-w-[32rem]">
          <HejPhoto
            className="hej-shape--blob aspect-[6/7] [--hej-shadow:var(--hej-butter)]"
            eager={false}
            imgClassName="object-[50%_82%]"
            photo={photos.crawlTogether}
          />
          <p className="hej-sticker absolute -top-3 -left-[2%] z-1 whitespace-nowrap [--hej-sticker:var(--hej-cream)] [--hej-tilt:-5deg]">
            {m.design_hej_caption_crawl()}
          </p>
          <HejPhoto
            className="absolute! -right-[7%] -bottom-[12%] aspect-[4/5] w-[42%] rotate-6 rounded-[1.75rem] [--hej-drop:6px] [--hej-shadow:var(--hej-lilac)]"
            eager={false}
            imgClassName="object-bottom"
            photo={photos.padsOverBaby}
          />
        </div>
        <div>
          <h2 className="hej-display hej-h2">{m.babies_title()}</h2>
          <p className="hej-copy mt-7 text-[clamp(1.2rem,4.4vw,1.4rem)]! font-[550]">
            {m.babies_body()}
          </p>
        </div>
      </div>
    </section>
  );
}

const bringItems = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<() => string>;

type HejBringAndVenueProps = {
  readonly venue: CourseVenue;
};

/** A spread: the packing list as stickers on cream, next to the pads and baby toys that are already on the mat, then the gym and its address on lilac. */
export function HejBringAndVenue(props: HejBringAndVenueProps) {
  return (
    <div className="hej-spread">
      <section className="hej-half bg-(--hej-cream)">
        <h2 className="hej-display hej-h2 lg:text-[clamp(3rem,6vw,5.25rem)]!">{m.bring_title()}</h2>
        <p className="hej-copy mt-6 font-[550]">{m.bring_intro()}</p>
        <div className="hej-bring mt-9">
          <ul className="hej-pack">
            {bringItems.map((item) => (
              <li key={item()}>{item()}</li>
            ))}
          </ul>
          <figure className="hej-bring__photo">
            <HejPhoto
              className="hej-shape--soft aspect-square rotate-3 [--hej-shadow:var(--hej-coral)]"
              eager={false}
              imgClassName="object-[50%_62%]"
              photo={photos.padsAndToys}
            />
            <figcaption className="hej-sticker [--hej-sticker:var(--hej-butter)] [--hej-tilt:-4deg]">
              {m.design_hej_caption_toys()}
            </figcaption>
          </figure>
        </div>
      </section>
      <section className="hej-half bg-(--hej-lilac)">
        <h2 className="hej-display hej-h2 lg:text-[clamp(3rem,6vw,5.25rem)]!">{m.venue_title()}</h2>
        <p className="hej-copy mt-6 font-[550]">{m.venue_body()}</p>
        <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-10">
          <a
            className="hej-address"
            href={googleMapsUrl(props.venue)}
            rel="noopener noreferrer"
            target="_blank"
          >
            <address className="not-italic">
              <span className="hej-address__name">{props.venue.name}</span>
              <span className="hej-address__street">{props.venue.address}</span>
              <span className="hej-address__name">{props.venue.city}</span>
            </address>
            <span className="hej-address__map">{m.calendar_map_link()}</span>
          </a>
          <HejPhoto
            className="hej-shape--blob aspect-[4/5] w-[min(62%,14rem)] rotate-6 [--hej-shadow:var(--hej-pink)] max-sm:ml-auto lg:w-64"
            eager={false}
            imgClassName="object-[50%_78%]"
            photo={photos.padsMirror}
          />
        </div>
      </section>
    </div>
  );
}

export function HejAbout() {
  return (
    <section className="hej-page bg-(--hej-coral)" id="about">
      <div className="hej-wrap grid items-center gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="relative mx-auto w-[min(72%,21rem)] lg:col-span-5 lg:w-full lg:max-w-sm">
          <HejPhoto
            className="hej-shape--arch aspect-[3/5] -rotate-2 [--hej-shadow:var(--hej-butter)]"
            eager={false}
            imgClassName="object-[50%_76%]"
            photo={photos.sofieSelfie}
          />
          <p className="hej-sticker absolute -right-[12%] bottom-[9%] [--hej-sticker:var(--hej-butter)] [--hej-tilt:5deg]">
            {m.design_hej_caption_keys()}
          </p>
        </div>
        <div className="lg:col-span-7">
          <h2 className="hej-display hej-h2">{m.about_title()}</h2>
          <p className="hej-copy mt-7 text-[clamp(1.2rem,4.4vw,1.4rem)]! font-[550]">
            {m.about_body()}
          </p>
          <p className="mt-6 text-base font-[650]">{m.about_placeholder_note()}</p>
        </div>
      </div>
    </section>
  );
}

export function HejCommunity() {
  return (
    <section className="hej-page bg-(--hej-butter)">
      <div className="hej-wrap grid items-center gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <h2 className="hej-display hej-h2">{m.community_title()}</h2>
          <p className="hej-copy mt-7 text-[clamp(1.2rem,4.4vw,1.4rem)]! font-[550]">
            {m.community_body()}
          </p>
          <a
            className="hej-btn hej-btn--arrow mt-9 [--hej-btn:var(--hej-pink)]"
            href={INSTAGRAM_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            {m.design_hej_handle({ handle: INSTAGRAM_HANDLE })}
          </a>
        </div>
        <div className="mx-auto w-[min(84%,24rem)] lg:col-span-5 lg:w-full lg:max-w-sm">
          <HejPhoto
            className="hej-shape--soft aspect-[4/5] rotate-2 [--hej-shadow:var(--hej-coral)]"
            eager={false}
            imgClassName="object-[50%_42%]"
            photo={photos.padsAndBaby}
          />
        </div>
      </div>
    </section>
  );
}

export function HejPersonalTraining() {
  return (
    <section className="hej-page bg-(--hej-lilac)">
      <div className="hej-wrap grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="mx-auto w-[min(84%,24rem)] lg:col-span-6 lg:w-full lg:max-w-sm">
          <HejPhoto
            className="hej-shape--soft aspect-[3/4] -rotate-2 [--hej-shadow:var(--hej-pink)]"
            eager={false}
            imgClassName="object-[50%_8%]"
            photo={photos.padsMural}
          />
        </div>
        <div className="lg:col-span-6">
          <h2 className="hej-display hej-h2">{m.pt_title()}</h2>
          <p className="hej-copy mt-6 text-[clamp(1.2rem,4.4vw,1.4rem)]! font-[550]">
            {m.pt_body()}
          </p>
          <a className="hej-btn hej-btn--arrow mt-8" href={MAILTO}>
            {m.pt_cta()}
          </a>
        </div>
      </div>
    </section>
  );
}
