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
  renderPasswordResetEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import type { EmailEnvelope, RenderedEmail } from "@strongbysofie/email";

import { bookedSessions } from "./calendarLinks";
import type { CourseFields } from "./courseRules";
import { DEMO_COURSES, DEMO_SELLER } from "./demoData";
import { confirmationEmailInput, notificationEmailInput, receiptEmailInput } from "./emailInputs";
import type { BookingEmailContext, ReceiptEmailContext } from "./emailInputs";
import { previewVariant } from "./emailPreviewCatalog";
import type { EmailPreviewRequest } from "./emailPreviewCatalog";
import type { ParticipantContact } from "./bookings";
import type { SupportedLocale } from "./i18n";
import { buildReceipt, openedReceipt } from "./receipts";

function demoCourse(slug: string): CourseFields {
  const course = DEMO_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`No demo course ${slug}`);
  }
  return course;
}

/** A booking of the spring mammaträning on both days, or of the single class between the holidays. */
function bookingFacts(opts: {
  contact: ParticipantContact;
  locale: SupportedLocale;
  single: boolean;
  siteUrl: string;
}): Omit<BookingEmailContext, "payment"> {
  const course = demoCourse(opts.single ? "mellandagspass-2026" : "mammatraning-var-2027");
  const sessionIds = course.sessions.map((session) => session.id);
  return {
    booking: {
      amountSek:
        course.prices.find((price) => price.sessionsPerWeek === sessionIds.length)?.amountSek ?? 0,
      details: {
        babyAge: opts.single ? null : "4 månader",
        health: opts.single ? "" : "Lite ont i ena axeln sedan förlossningen.",
        instagramHandle: opts.single ? null : "anna.tranar",
      },
      locale: opts.locale,
      participant: { contact: opts.contact, name: "Anna Andersson" },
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
  };
}

const ANNA: ParticipantContact = { email: "anna.andersson@example.com", kind: "email" };

/**
 * The receipt of a made-up booking: paid with Swish (the course without
 * VAT; the single class with 6 % VAT), or, for the receipt email of an
 * invoiced booking, marked paid by bankgiro.
 */
function demoReceipt(
  facts: Omit<BookingEmailContext, "payment">,
  opts: { single: boolean; via: "bankgiro" | "swish" },
) {
  const course = facts.course;
  const paidOn = opts.single ? "2026-12-18" : "2027-01-13";
  const stored = buildReceipt({
    amountSek: facts.booking.amountSek,
    bookingReference: facts.booking.reference,
    buyerName: facts.booking.participant.name,
    course: { ...course, sessions: [...course.sessions] },
    issuedAt: opts.single ? Date.UTC(2026, 11, 18, 10) : Date.UTC(2027, 0, 13, 10),
    number: opts.single ? "SBS-2026-0013" : "SBS-2027-0001",
    payment:
      opts.via === "swish"
        ? { method: "swish", paidOn, paymentReference: "1E2FC19E5E5E4E18916609B7F8911C12" }
        : { method: "legacyManual", paidOn, via: "bankgiro" },
    seller: {
      addressLines: DEMO_SELLER.addressLines,
      approvedForFSkatt: DEMO_SELLER.approvedForFSkatt,
      name: DEMO_SELLER.name,
      organisationNumberEncrypted: "",
      vat: opts.single ? { ratePercent: 6, registered: true } : DEMO_SELLER.vat,
    },
    sessionIds: facts.booking.sessionIds,
    sessionsPerWeek: facts.booking.sessionIds.length,
  });
  return openedReceipt({ organisationNumber: DEMO_SELLER.organisationNumber, receipt: stored });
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
      const single = variant.startsWith("single");
      const facts = bookingFacts({ ...common, contact: ANNA, single });
      const context: BookingEmailContext = {
        ...facts,
        payment: variant.endsWith("paid")
          ? { kind: "paid", receipt: demoReceipt(facts, { single, via: "swish" }) }
          : { kind: "invoiced" },
      };
      return await renderBookingConfirmationEmail(confirmationEmailInput(context, envelope));
    }
    case "booking-notification": {
      const noEmail = variant === "no-email";
      const facts = bookingFacts({
        ...common,
        contact: noEmail ? { kind: "none" } : ANNA,
        single: variant === "single",
      });
      const adminUrl = `${envelope.siteUrl.replace(/\/$/, "")}/admin`;
      return await renderBookingNotificationEmail(
        notificationEmailInput(
          { adminUrl, confirmation: noEmail ? "noEmail" : "delivered", context: facts },
          envelope,
        ),
      );
    }
    case "receipt": {
      const single = variant === "single-vat";
      const facts = bookingFacts({ ...common, contact: ANNA, single });
      const context: ReceiptEmailContext = {
        bookingUrl: facts.bookingUrl,
        calendar: {
          courseRef: facts.course.id,
          sessions: bookedSessions(facts.course.sessions, facts.booking.sessionIds),
        },
        locale: request.locale,
        participantName: facts.booking.participant.name,
        receipt: demoReceipt(facts, { single, via: "bankgiro" }),
      };
      return await renderReceiptEmail(receiptEmailInput(context, envelope));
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
