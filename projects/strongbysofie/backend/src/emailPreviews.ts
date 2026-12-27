/**
 * Every email the site sends, with made-up data built in, for the admin's
 * email preview (`/admin/emails`) and its "send a test to me" button
 * (`emailPreview.sendTest`). Each preview goes through the same steps as a
 * real message: a context like the one `convex/bookings.ts` hands over,
 * `emailInputs.ts`, and the `render*` function from `@strongbysofie/email`
 * the backend sends with. Nothing here is real: the people are made up, the
 * course and seller are the demo ones (`demoData.ts`), and the booking
 * link leads to no booking.
 */
import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderFreeBookingEmail,
  renderPasswordResetEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import type { EmailEnvelope, RenderedEmail } from "@strongbysofie/email";

import { bookedSessions } from "./calendarLinks";
import type { CourseFields } from "./courseRules";
import { DEMO_COURSES, DEMO_SELLER } from "./demoData";
import {
  confirmationEmailInput,
  freeBookingEmailInput,
  notificationEmailInput,
  receiptEmailInput,
} from "./emailInputs";
import type { BookingEmailContext, ReceiptEmailContext } from "./emailInputs";
import { previewVariant, previewVat } from "./emailPreviewCatalog";
import type { EmailPreviewRequest, EmailPreviewVat } from "./emailPreviewCatalog";
import type { SupportedLocale } from "./i18n";
import { buildReceipt, openedReceipt } from "./receipts";
import type { SellerVat } from "./seller";

/** 12 January 2027, in the morning in Stockholm: when the made-up booking was made. */
const BOOKED_AT = Date.UTC(2027, 0, 12, 9, 30);

function demoCourse(slug: string): CourseFields {
  const course = DEMO_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`No demo course ${slug}`);
  }
  return course;
}

/**
 * The made-up seller's VAT in each case: registered at 6% (the rate for
 * sports and exercise), or not registered. Set here rather than read from
 * `DEMO_SELLER`, so both can always be previewed.
 */
const PREVIEW_VAT = {
  registered: { ratePercent: 6, registered: true },
  unregistered: { registered: false },
} as const satisfies Record<EmailPreviewVat, SellerVat>;

/** A booking of the spring mammaträning on both days, or of the single class between the holidays. */
function bookingContext(opts: {
  locale: SupportedLocale;
  single: boolean;
  siteUrl: string;
  vat: EmailPreviewVat;
  withPayment: boolean;
}): BookingEmailContext {
  const course = demoCourse(opts.single ? "mellandagspass-2026" : "mammatraning-var-2027");
  const sessionIds = course.sessions.map((session) => session.id);
  return {
    booking: {
      amountSek:
        course.prices.find((price) => price.sessionsPerWeek === sessionIds.length)?.amountSek ?? 0,
      createdAt: opts.single ? Date.UTC(2026, 11, 16, 9, 30) : BOOKED_AT,
      details: {
        babyAge: opts.single ? null : "4 månader",
        health: opts.single ? "" : "Lite ont i ena axeln sedan förlossningen.",
        instagramHandle: opts.single ? null : "anna.tranar",
      },
      locale: opts.locale,
      participant: {
        email: "anna.andersson@example.com",
        name: "Anna Andersson",
      },
      reference: "Q2MXHP",
      sessionIds,
    },
    bookingUrl: `${opts.siteUrl.replace(/\/$/, "")}/booking/exempel`,
    course: {
      // A made-up course has no id; its slug leads to the demo course on a
      // local backend or a preview, as the real email's id does.
      id: course.slug,
      kind: course.kind,
      sessions: course.sessions,
      startDate: course.startDate,
      title: course.title,
      venue: course.venue,
      weeks: course.weeks,
    },
    payment: opts.withPayment ? DEMO_SELLER.payment : null,
    vat: PREVIEW_VAT[opts.vat],
  };
}

/** A paid booking's receipt: the course paid by bankgiro, or the single class by Swish. */
function receiptContext(opts: {
  locale: SupportedLocale;
  single: boolean;
  siteUrl: string;
  vat: EmailPreviewVat;
}): ReceiptEmailContext {
  const booking = bookingContext({ ...opts, withPayment: true });
  const course = booking.course;
  const stored = buildReceipt({
    amountSek: booking.booking.amountSek,
    bookingReference: booking.booking.reference,
    buyerName: booking.booking.participant.name,
    course: { ...course, sessions: [...course.sessions] },
    issuedAt: opts.single ? Date.UTC(2026, 11, 18, 10) : Date.UTC(2027, 0, 14, 10),
    number: opts.single ? "2026-013" : "2027-001",
    payment: opts.single
      ? { method: "swish", paidOn: "2026-12-18" }
      : { method: "bankgiro", paidOn: "2027-01-13" },
    seller: {
      addressLines: DEMO_SELLER.addressLines,
      approvedForFSkatt: DEMO_SELLER.approvedForFSkatt,
      name: DEMO_SELLER.name,
      organisationNumberEncrypted: "",
      vat: PREVIEW_VAT[opts.vat],
    },
    sessionIds: booking.booking.sessionIds,
    sessionsPerWeek: booking.booking.sessionIds.length,
  });
  return {
    bookingUrl: booking.bookingUrl,
    calendar: {
      courseRef: course.id,
      sessions: bookedSessions(course.sessions, booking.booking.sessionIds),
    },
    locale: opts.locale,
    participant: booking.booking.participant,
    receipt: openedReceipt({ organisationNumber: DEMO_SELLER.organisationNumber, receipt: stored }),
  };
}

/**
 * The email `request` names, rendered for `envelope` exactly as the
 * backend would send it, from a seller with or without VAT. The admins'
 * notification is always in Swedish; its language says which language the
 * made-up participant booked in.
 */
export async function renderEmailPreview(
  request: EmailPreviewRequest,
  envelope: EmailEnvelope,
): Promise<RenderedEmail> {
  const variant = previewVariant(request);
  const common: Pick<EmailPreviewRequest, "locale"> &
    Pick<EmailEnvelope, "siteUrl"> & { readonly vat: EmailPreviewVat } = {
    locale: request.locale,
    siteUrl: envelope.siteUrl,
    vat: previewVat(request.vat),
  };
  switch (request.email) {
    case "booking-confirmation": {
      const context = bookingContext({
        ...common,
        single: variant.startsWith("single"),
        withPayment: variant.endsWith("payment"),
      });
      return await renderBookingConfirmationEmail(confirmationEmailInput(context, envelope));
    }
    case "booking-notification": {
      const context = bookingContext({
        ...common,
        single: variant === "single",
        withPayment: false,
      });
      const adminUrl = `${envelope.siteUrl.replace(/\/$/, "")}/admin`;
      return await renderBookingNotificationEmail(
        notificationEmailInput({ adminUrl, confirmation: "delivered", context }, envelope),
      );
    }
    case "receipt": {
      const context = receiptContext({ ...common, single: variant === "single" });
      return await renderReceiptEmail(receiptEmailInput(context, envelope));
    }
    case "free-booking": {
      const booking = bookingContext({
        ...common,
        single: variant === "single",
        withPayment: false,
      });
      const course = booking.course;
      return await renderFreeBookingEmail(
        freeBookingEmailInput(
          {
            bookingUrl: booking.bookingUrl,
            calendar: {
              courseRef: course.id,
              sessions: bookedSessions(course.sessions, booking.booking.sessionIds),
            },
            course,
            locale: request.locale,
            participant: booking.booking.participant,
            reference: booking.booking.reference,
            sessionIds: booking.booking.sessionIds,
          },
          envelope,
        ),
      );
    }
    case "password-reset": {
      return await renderPasswordResetEmail({
        ...envelope,
        locale: request.locale,
        resetUrl: `${envelope.siteUrl.replace(/\/$/, "")}/auth/reset-password?token=exempel`,
      });
    }
  }
}
