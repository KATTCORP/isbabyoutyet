/**
 * `/features`: the tour, a section per part of the product, each beside
 * the real component it describes.
 */
import { cn } from "cn";
import { CheckIcon, CreditCardIcon, MailIcon, RssIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ClosingCta } from "@/components/marketing/landing-view";
import { PageHeader, Section, SectionIntro } from "@/components/marketing/marketing-ui";
import {
  BilingualShot,
  BookingShot,
  CalendarShot,
  ClientsShot,
  DashboardShot,
  FullSessionShot,
  ScheduleShot,
  SessionListShot,
  StudioPageShot,
  ThemeGallery,
} from "@/components/marketing/product-shots";
import { InviteAndDemoLinks } from "@/components/marketing/marketing-ui";
import { THEME_SHOWCASE } from "@/content/showcase";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A feature: its words on one side, the product on the other. */
function FeatureRow(props: {
  children: ReactNode;
  eyebrow: string;
  id: string;
  lead: string;
  points: ReadonlyArray<string>;
  reverse: boolean;
  title: string;
}) {
  return (
    <section
      aria-labelledby={`${props.id}-title`}
      className="scroll-mt-24 border-t border-mk-line px-5 py-20 sm:px-8 sm:py-24"
      id={props.id}
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className={cn("mk-reveal flex flex-col gap-5", props.reverse && "lg:order-2")}>
          <span className="mk-eyebrow text-mk-track-ink">{props.eyebrow}</span>
          <h2 className="mk-display text-4xl sm:text-5xl" id={`${props.id}-title`}>
            {props.title}
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-mk-ink-muted">{props.lead}</p>
          <ul className="flex flex-col gap-3">
            {props.points.map((point) => (
              <li className="flex items-start gap-3" key={point}>
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-mk-track text-mk-on-track">
                  <CheckIcon aria-hidden="true" className="size-3" />
                </span>
                <span className="leading-relaxed">{point}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mk-reveal relative">{props.children}</div>
      </div>
    </section>
  );
}

const COMING = [
  {
    body: () => m.mk_coming_payments_body(),
    icon: CreditCardIcon,
    title: () => m.mk_coming_payments_title(),
  },
  { body: () => m.mk_coming_email_body(), icon: MailIcon, title: () => m.mk_coming_email_title() },
  { body: () => m.mk_coming_feed_body(), icon: RssIcon, title: () => m.mk_coming_feed_title() },
] as const;

/**
 * The features page.
 *
 * @internal
 */
export function FeaturesView(props: { locale: Locale }) {
  const locale = props.locale;
  return (
    <>
      <PageHeader
        eyebrow={m.mk_features_page_eyebrow()}
        lead={m.mk_features_page_lead()}
        title={m.mk_features_page_title()}
      >
        <div className="mt-4">
          <InviteAndDemoLinks />
        </div>
      </PageHeader>

      <FeatureRow
        eyebrow={m.mk_feature_page_eyebrow()}
        id="studio-page"
        lead={m.mk_feature_page_lead()}
        points={[
          m.mk_feature_page_point_1(),
          m.mk_feature_page_point_2(),
          m.mk_feature_page_point_3(),
        ]}
        reverse={false}
        title={m.mk_feature_page_title()}
      >
        <StudioPageShot className="mk-fade h-[28rem]" locale={locale} />
      </FeatureRow>

      <Section className="pt-0 sm:pt-0" id="themes" labelledBy="themes-title">
        <SectionIntro
          eyebrow={m.mk_themes_eyebrow()}
          id="themes-title"
          lead={m.mk_themes_lead()}
          title={m.mk_themes_title()}
        />
        <div className="mt-12">
          <ThemeGallery count={THEME_SHOWCASE.length} locale={locale} />
        </div>
      </Section>

      <FeatureRow
        eyebrow={m.mk_feature_booking_eyebrow()}
        id="booking"
        lead={m.mk_feature_booking_lead()}
        points={[
          m.mk_feature_booking_point_1(),
          m.mk_feature_booking_point_2(),
          m.mk_feature_booking_point_3(),
        ]}
        reverse={true}
        title={m.mk_feature_booking_title()}
      >
        <BookingShot className="mx-auto h-[36rem] w-[18rem]" locale={locale} />
      </FeatureRow>

      <FeatureRow
        eyebrow={m.mk_feature_schedule_eyebrow()}
        id="schedule"
        lead={m.mk_feature_schedule_lead()}
        points={[
          m.mk_feature_schedule_point_1(),
          m.mk_feature_schedule_point_2(),
          m.mk_feature_schedule_point_3(),
        ]}
        reverse={false}
        title={m.mk_feature_schedule_title()}
      >
        <div className="flex flex-col gap-5">
          <DashboardShot className="mk-fade h-[24rem]" />
          <ScheduleShot className="mk-fade h-[20rem] lg:ml-16" />
        </div>
      </FeatureRow>

      <FeatureRow
        eyebrow={m.mk_feature_waitlist_eyebrow()}
        id="waitlists"
        lead={m.mk_feature_waitlist_lead()}
        points={[
          m.mk_feature_waitlist_point_1(),
          m.mk_feature_waitlist_point_2(),
          m.mk_feature_waitlist_point_3(),
        ]}
        reverse={true}
        title={m.mk_feature_waitlist_title()}
      >
        <div className="relative flex flex-col items-center gap-6 sm:block sm:min-h-[22rem]">
          <SessionListShot className="w-full max-w-md" />
          <FullSessionShot className="sm:absolute sm:right-0 sm:bottom-0" locale={locale} />
        </div>
      </FeatureRow>

      <FeatureRow
        eyebrow={m.mk_feature_clients_eyebrow()}
        id="clients"
        lead={m.mk_feature_clients_lead()}
        points={[
          m.mk_feature_clients_point_1(),
          m.mk_feature_clients_point_2(),
          m.mk_feature_clients_point_3(),
        ]}
        reverse={false}
        title={m.mk_feature_clients_title()}
      >
        <ClientsShot className="mk-fade h-[26rem]" />
      </FeatureRow>

      <FeatureRow
        eyebrow={m.mk_feature_calendar_eyebrow()}
        id="calendar"
        lead={m.mk_feature_calendar_lead()}
        points={[
          m.mk_feature_calendar_point_1(),
          m.mk_feature_calendar_point_2(),
          m.mk_feature_calendar_point_3(),
        ]}
        reverse={true}
        title={m.mk_feature_calendar_title()}
      >
        <CalendarShot
          className="mk-fade mx-auto h-[36rem] w-[18rem]"
          locale={locale}
          scrolled={false}
        />
      </FeatureRow>

      <FeatureRow
        eyebrow={m.mk_feature_languages_eyebrow()}
        id="languages"
        lead={m.mk_feature_languages_lead()}
        points={[
          m.mk_feature_languages_point_1(),
          m.mk_feature_languages_point_2(),
          m.mk_feature_languages_point_3(),
        ]}
        reverse={false}
        title={m.mk_feature_languages_title()}
      >
        <BilingualShot className="" />
      </FeatureRow>

      <Section className="border-t border-mk-line" id="coming" labelledBy="coming-title">
        <SectionIntro
          eyebrow={m.mk_coming_eyebrow()}
          id="coming-title"
          lead={m.mk_coming_lead()}
          title={m.mk_coming_title()}
        />
        <ul className="mt-12 grid gap-5 md:grid-cols-3">
          {COMING.map((item) => {
            const Icon = item.icon;
            return (
              <li
                className="mk-reveal flex flex-col gap-3 rounded-mk-lg border border-dashed border-mk-line p-7"
                key={item.title()}
              >
                <span className="flex items-center justify-between">
                  <Icon aria-hidden="true" className="size-6 text-mk-track" />
                  <span className="rounded-full bg-mk-track-soft px-2.5 py-0.5 text-xs font-semibold text-mk-track-ink">
                    {m.mk_coming_soon()}
                  </span>
                </span>
                <h3 className="mk-display text-2xl">{item.title()}</h3>
                <p className="leading-relaxed text-mk-ink-muted">{item.body()}</p>
              </li>
            );
          })}
        </ul>
      </Section>

      <ClosingCta />
    </>
  );
}
