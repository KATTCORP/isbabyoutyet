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
  renderClassCancelledEmail,
  renderPasswordResetEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import type { EmailEnvelope, RenderedEmail } from "@strongbysofie/email";

import { bookedSessions } from "./calendarLinks";
import type { CourseFields } from "./courseRules";
import { DEMO_CANCELLED_CLASS, DEMO_COURSES, DEMO_SELLER } from "./demoData";
import {
  classCancelledEmailInput,
  confirmationEmailInput,
  notificationEmailInput,
  receiptEmailInput,
} from "./emailInputs";
import type {
  BookingEmailContext,
  ClassCancelledEmailContext,
  ReceiptEmailContext,
} from "./emailInputs";
import { previewVariant } from "./emailPreviewCatalog";
import type { EmailPreviewRequest } from "./emailPreviewCatalog";
import type { SupportedLocale } from "./i18n";
import { buildReceipt, openedReceipt } from "./receipts";

/** 12 January 2027, in the morning in Stockholm: when the made-up booking was made. */
const BOOKED_AT = Date.UTC(2027, 0, 12, 9, 30);

function demoCourse(slug: string): CourseFields {
  const course = DEMO_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`No demo course ${slug}`);
  }
  return course;
}

/** A booking of the spring mammaträning on both days, or of the single class between the holidays. */
function bookingContext(opts: {
  locale: SupportedLocale;
  single: boolean;
  siteUrl: string;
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
  };
}

/** A paid booking's receipt: the course by bankgiro without VAT, or the single class by Swish with 6 % VAT. */
function receiptContext(opts: {
  locale: SupportedLocale;
  single: boolean;
  siteUrl: string;
}): ReceiptEmailContext {
  const booking = bookingContext({ ...opts, withPayment: true });
  const course = booking.course;
  const stored = buildReceipt({
    amountSek: booking.booking.amountSek,
    bookingReference: booking.booking.reference,
    buyerName: booking.booking.participant.name,
    course: { ...course, sessions: [...course.sessions] },
    issuedAt: opts.single ? Date.UTC(2026, 11, 18, 10) : Date.UTC(2027, 0, 14, 10),
    number: opts.single ? "SBS-2026-0013" : "SBS-2027-0001",
    payment: opts.single
      ? { method: "swish", paidOn: "2026-12-18" }
      : { method: "bankgiro", paidOn: "2027-01-13" },
    seller: {
      addressLines: DEMO_SELLER.addressLines,
      approvedForFSkatt: DEMO_SELLER.approvedForFSkatt,
      name: DEMO_SELLER.name,
      organisationNumberEncrypted: "",
      vat: opts.single ? { ratePercent: 6, registered: true } : DEMO_SELLER.vat,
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
 * backend would send it. The admins' notification is always in Swedish;
 * its language says which language the made-up participant booked in.
 */
export async function renderEmailPreview(
  request: EmailPreviewRequest,
  envelope: EmailEnvelope,
): Promise<RenderedEmail> {
  const variant = previewVariant(request);
  const common: Pick<EmailPreviewRequest, "locale"> & Pick<EmailEnvelope, "siteUrl"> = {
    locale: request.locale,
    siteUrl: envelope.siteUrl,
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
      const context = receiptContext({ ...common, single: variant === "single-vat" });
      return await renderReceiptEmail(receiptEmailInput(context, envelope));
    }
    case "class-cancelled": {
      // The spring course's third Tuesday, with a message; or the single class, without.
      const single = variant === "single";
      const context = bookingContext({ ...common, single, withPayment: false });
      // The same as the cancel form's live preview renders.
      return await renderClassCancelledPreview(
        {
          booking: context.booking,
          bookingUrl: context.bookingUrl,
          cancellation: single
            ? {
                date: context.course.startDate,
                message: null,
                reason: "Gymmet är stängt för reparation",
                sessionId: "tue",
              }
            : {
                date: DEMO_CANCELLED_CLASS.date,
                message: DEMO_CANCELLED_CLASS.message,
                reason: DEMO_CANCELLED_CLASS.reason,
                sessionId: DEMO_CANCELLED_CLASS.sessionId,
              },
          course: { ...context.course, cancelledClasses: [] },
          // Before the course starts: the rest of it is still to come.
          today: context.course.startDate,
        },
        envelope,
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

/**
 * The email about a class Sofie is cancelling, as it would go to someone
 * booked on it: the admin's cancel form shows it while she writes the
 * reason and her message (importing this module on demand), and the email
 * preview's "Inställt pass" shows it with made-up data.
 */
export async function renderClassCancelledPreview(
  context: ClassCancelledEmailContext,
  envelope: EmailEnvelope,
): Promise<RenderedEmail> {
  return await renderClassCancelledEmail(classCancelledEmailInput(context, envelope));
}
