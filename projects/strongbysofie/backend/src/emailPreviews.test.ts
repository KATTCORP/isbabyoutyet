import type { EmailEnvelope } from "@strongbysofie/email";
import { expect, test } from "vitest";
import { EMAIL_PREVIEWS, EMAIL_PREVIEW_IDS, previewVariant } from "./emailPreviewCatalog";
import type { ClassCancelledEmailContext } from "./emailInputs";
import { renderClassCancelledPreview, renderEmailPreview } from "./emailPreviews";

const ENVELOPE: EmailEnvelope = { siteUrl: "http://localhost:3004", subjectPrefix: "" };

test("every email renders in every case and both languages, with the site's links", async () => {
  for (const email of EMAIL_PREVIEW_IDS) {
    for (const variant of EMAIL_PREVIEWS[email]) {
      for (const locale of ["sv", "en"] as const) {
        const rendered = await renderEmailPreview({ email, locale, variant }, ENVELOPE);
        expect(rendered.subject.length).toBeGreaterThan(0);
        expect(rendered.html).toContain("http://localhost:3004/email/logo-on-black@2x.png");
        expect(rendered.text).toContain("http://localhost:3004/");
      }
    }
  }
});

test("the confirmation's cases: a course or a single class, with payment details or the invoice", async () => {
  const text = async (variant: string) =>
    (await renderEmailPreview({ email: "booking-confirmation", locale: "sv", variant }, ENVELOPE))
      .text;

  expect(await text("course-payment")).toContain(
    "Betala 1 650 kr till bankgiro 000-0000 eller Swish 070-174 06 99 senast 22 januari 2027",
  );
  expect(await text("course-payment")).toContain("6 veckor");
  expect(await text("course-invoice")).toContain("Fakturan kommer från mig");
  expect(await text("single-payment")).toContain("Tisdag 29 december 2026 18:00–19:15");
  expect(await text("single-payment")).toContain("senast 26 december 2026");
  expect(await text("single-invoice")).not.toContain("bankgiro");
});

test("the notification is Swedish whatever the language, which then says how the participant booked", async () => {
  const en = await renderEmailPreview(
    { email: "booking-notification", locale: "en", variant: "single" },
    ENVELOPE,
  );
  expect(en.subject).toBe("Ny bokning: Anna Andersson, Mellandagspass");
  expect(en.text).toContain("Språk: Engelska");
  expect(en.text).toContain("http://localhost:3004/admin");
});

test("the receipt's cases: a course without VAT, a single class with it", async () => {
  const course = await renderEmailPreview(
    { email: "receipt", locale: "sv", variant: "course" },
    ENVELOPE,
  );
  const single = await renderEmailPreview(
    { email: "receipt", locale: "sv", variant: "single-vat" },
    ENVELOPE,
  );
  expect(course.text).toContain("Ingen moms debiteras");
  expect(course.text).toContain("Organisationsnummer: 000000-0000");
  expect(single.text).toContain("varav moms (6 %): 8,49 kr");
  expect(single.subject).toBe("Ditt kvitto SBS-2026-0013");
});

test("an unknown case shows the email's first", () => {
  expect(previewVariant({ email: "receipt", variant: "nonsense" })).toBe("course");
  expect(previewVariant({ email: "receipt", variant: "single-vat" })).toBe("single-vat");
});

test("the confirmation and the receipt previews link the booked days to a calendar", async () => {
  for (const email of ["booking-confirmation", "receipt"] as const) {
    const { text } = await renderEmailPreview(
      { email, locale: "en", variant: email === "receipt" ? "course" : "course-payment" },
      ENVELOPE,
    );
    expect(text).toContain(
      "Open in your calendar: http://localhost:3004/calendar/mammatraning-var-2027.ics?sessions=",
    );
    expect(text).not.toContain("/google/");
  }
});

/** Six Tuesdays from 19 January 2027. */
const COURSE: ClassCancelledEmailContext["course"] = {
  cancelledClasses: [],
  sessions: [{ endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 }],
  startDate: "2027-01-19",
  title: { en: "Postnatal training", sv: "Mammaträning" },
  venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
  weeks: 6,
};

test("the cancel form's preview is the email as the person booked would get it", async () => {
  const email = await renderClassCancelledPreview(
    {
      booking: { locale: "en", participant: { name: "Beth Berg" }, sessionIds: ["tue"] },
      bookingUrl: "https://strongbysofie.se/booking/exempel",
      cancellation: {
        date: "2027-02-02",
        message: "See you Thursday!",
        reason: "I'm ill",
        sessionId: "tue",
      },
      course: COURSE,
      today: "2027-01-20",
    },
    { siteUrl: "https://strongbysofie.se", subjectPrefix: "" },
  );

  expect(email.subject).toBe("Cancelled: Postnatal training, Tuesday, 2 February 2027");
  expect(email.text).toContain("Hi Beth!");
  expect(email.text).toContain("I'm ill");
  expect(email.text).toContain("See you Thursday!");
  expect(email.text).toContain("Your other classes go ahead as usual.");
});

test("'the rest goes ahead' only when something does: not with the rest past or cancelled", async () => {
  const say = async (context: Pick<ClassCancelledEmailContext, "course" | "today">) =>
    (
      await renderClassCancelledPreview(
        {
          booking: { locale: "en", participant: { name: "Beth Berg" }, sessionIds: ["tue"] },
          bookingUrl: "https://strongbysofie.se/booking/exempel",
          cancellation: { date: "2027-02-16", message: null, reason: "I'm ill", sessionId: "tue" },
          ...context,
        },
        { siteUrl: "https://strongbysofie.se", subjectPrefix: "" },
      )
    ).text;
  const goesAhead = "Your other classes go ahead as usual.";

  // The last Tuesday (23 February) is still to come.
  expect(await say({ course: COURSE, today: "2027-02-10" })).toContain(goesAhead);
  // ...but not when it is cancelled too,
  expect(
    await say({
      course: { ...COURSE, cancelledClasses: [{ date: "2027-02-23", sessionId: "tue" }] },
      today: "2027-02-10",
    }),
  ).not.toContain(goesAhead);
  // ...or the cancelled one is the last.
  expect(await say({ course: { ...COURSE, weeks: 5 }, today: "2027-02-10" })).not.toContain(
    goesAhead,
  );
});
