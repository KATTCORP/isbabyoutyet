/**
 * `/demo`: a guided tour. First the public demo studio (Norrsken, live at
 * `/norrsken-studio`), then the coach's side, then the booking flow, all
 * as the real components. On dev and previews, a panel signs straight in
 * as a seeded test coach.
 */
import { ArrowUpRightIcon, MousePointerClickIcon } from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { DemoAccountPicker } from "@/components/auth/demo-account-picker";
import type { Credentials } from "@/components/auth/login-view";
import { Form, useZodForm } from "@/components/Form";
import { ClosingCta } from "@/components/marketing/landing-view";
import { PageHeader, primaryButtonClass } from "@/components/marketing/marketing-ui";
import {
  BookingShot,
  CalendarShot,
  ClientsShot,
  DashboardShot,
  DemoStudioShot,
  SessionsPhoneShot,
  ScheduleShot,
} from "@/components/marketing/product-shots";
import { StudioPreviewCard } from "@/components/manage/studio-preview";
import { DEMO_PUBLIC_STUDIO } from "@/content/showcase";
import { localizedIn } from "@/lib/format";
import { studioPageAddress, studioPagePath } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

function TourStep(props: {
  children: ReactNode;
  id: string;
  lead: string;
  number: number;
  title: string;
}) {
  return (
    <section
      aria-labelledby={`${props.id}-title`}
      className="scroll-mt-24 border-t border-mk-line px-5 py-20 sm:px-8 sm:py-24"
      id={props.id}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12">
        <div className="mk-reveal grid gap-6 md:grid-cols-[6rem_minmax(0,1fr)]">
          <span className="mk-display text-7xl leading-none text-mk-track tabular-nums">
            {String(props.number).padStart(2, "0")}
          </span>
          <div className="flex max-w-2xl flex-col gap-4">
            <h2 className="mk-display text-4xl sm:text-5xl" id={`${props.id}-title`}>
              {props.title}
            </h2>
            <p className="text-lg leading-relaxed text-mk-ink-muted">{props.lead}</p>
          </div>
        </div>
        {props.children}
      </div>
    </section>
  );
}

const demoLoginSchema = z.object({ email: z.string(), password: z.string() });

/** Dev and previews: picking a seeded coach signs in as them and opens their dashboard. */
function DemoLoginPanel(props: { onSignIn: (values: Credentials) => Promise<void> }) {
  const form = useZodForm({
    defaultValues: { email: "", password: "" },
    schema: demoLoginSchema,
  });
  return (
    <section
      aria-labelledby="try-dashboard-title"
      className="mk-reveal mx-auto flex w-full max-w-6xl flex-col gap-6 rounded-mk-xl border-2 border-dashed border-mk-track/40 bg-mk-track-soft/50 p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10"
    >
      <div className="flex max-w-xl flex-col gap-2">
        <span className="mk-eyebrow flex items-center gap-2 text-mk-track-ink">
          <MousePointerClickIcon aria-hidden="true" className="size-4" />
          {m.mk_demo_login_eyebrow()}
        </span>
        <h2 className="mk-display text-3xl" id="try-dashboard-title">
          {m.mk_demo_login_title()}
        </h2>
        <p className="leading-relaxed text-mk-ink-muted">{m.mk_demo_login_body()}</p>
      </div>
      <div className="w-full sm:max-w-xs">
        <Form form={form} handleSubmit={props.onSignIn}>
          <DemoAccountPicker
            onPick={(coach) => {
              form.setValue("email", coach.email);
              form.setValue("password", coach.password);
            }}
          />
        </Form>
      </div>
    </section>
  );
}

/**
 * The demo tour.
 *
 * @internal
 */
export function DemoView(props: {
  demoLogin: boolean;
  locale: Locale;
  onDemoSignIn: (values: Credentials) => Promise<void>;
}) {
  const locale = props.locale;
  const studio = DEMO_PUBLIC_STUDIO;
  return (
    <>
      <PageHeader
        eyebrow={m.mk_demo_page_eyebrow()}
        lead={m.mk_demo_page_lead()}
        title={m.mk_demo_page_title()}
      >
        <nav aria-label={m.mk_demo_steps_label()} className="mt-4 flex flex-wrap gap-2">
          {[
            { id: "studio", label: m.mk_demo_step_studio() },
            { id: "coach", label: m.mk_demo_step_coach() },
            { id: "booking", label: m.mk_demo_step_booking() },
          ].map((step, index) => (
            <a
              className="inline-flex items-center gap-2 rounded-full border border-mk-line bg-mk-paper-raised px-4 py-2 text-sm font-semibold transition-colors hover:border-mk-track"
              href={`#${step.id}`}
              key={step.id}
            >
              <span className="text-mk-track tabular-nums">{index + 1}</span>
              {step.label}
            </a>
          ))}
        </nav>
      </PageHeader>

      {props.demoLogin ? (
        <div className="px-5 pb-16 sm:px-8">
          <DemoLoginPanel onSignIn={props.onDemoSignIn} />
        </div>
      ) : null}

      <TourStep
        id="studio"
        lead={m.mk_demo_studio_lead()}
        number={1}
        title={m.mk_demo_studio_title()}
      >
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <DemoStudioShot className="mk-fade h-[26rem] sm:h-[32rem]" locale={locale} />
          <aside className="mk-reveal flex flex-col gap-5 rounded-mk-xl border border-mk-line bg-mk-paper-raised p-7">
            <StudioPreviewCard
              accent={studio.accent}
              compact={false}
              name={studio.name}
              tagline={localizedIn(studio.tagline, locale)}
              theme={studio.theme}
            />
            <div className="flex flex-col gap-1">
              <span className="text-sm text-mk-ink-muted">{m.mk_demo_live_at()}</span>
              <span className="font-semibold">{studioPageAddress(studio.slug)}</span>
            </div>
            <p className="text-sm leading-relaxed text-mk-ink-muted">{m.mk_demo_studio_note()}</p>
            <a className={primaryButtonClass} href={studioPagePath(studio.slug)}>
              {m.mk_demo_open({ studio: studio.name })}
              <ArrowUpRightIcon aria-hidden="true" className="size-4" />
            </a>
          </aside>
        </div>
      </TourStep>

      <TourStep id="coach" lead={m.mk_demo_coach_lead()} number={2} title={m.mk_demo_coach_title()}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
          <DashboardShot className="mk-fade h-[26rem] lg:col-span-2 lg:h-[34rem]" />
          <ScheduleShot className="mk-fade h-[22rem]" />
          <ClientsShot className="mk-fade h-[22rem]" />
        </div>
      </TourStep>

      <TourStep
        id="booking"
        lead={m.mk_demo_booking_lead()}
        number={3}
        title={m.mk_demo_booking_title()}
      >
        <ol className="grid gap-10 md:grid-cols-3">
          <li className="flex flex-col items-center gap-5">
            <span className="mk-eyebrow text-mk-ink-muted">{m.mk_demo_booking_pick()}</span>
            <SessionsPhoneShot className="h-[34rem] w-full max-w-[17rem]" locale={locale} />
          </li>
          <li className="flex flex-col items-center gap-5">
            <span className="mk-eyebrow text-mk-ink-muted">{m.mk_demo_booking_details()}</span>
            <BookingShot className="h-[34rem] w-full max-w-[17rem]" locale={locale} />
          </li>
          <li className="flex flex-col items-center gap-5">
            <span className="mk-eyebrow text-mk-ink-muted">{m.mk_demo_booking_done()}</span>
            <CalendarShot
              className="h-[34rem] w-full max-w-[17rem]"
              locale={locale}
              scrolled={true}
            />
          </li>
        </ol>
      </TourStep>

      <ClosingCta />
    </>
  );
}
