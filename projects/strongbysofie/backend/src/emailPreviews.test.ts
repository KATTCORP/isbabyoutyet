import type { EmailEnvelope } from "@strongbysofie/email";
import { expect, test } from "vitest";
import { EMAIL_PREVIEWS, EMAIL_PREVIEW_IDS, previewVariant } from "./emailPreviewCatalog";
import { renderEmailPreview } from "./emailPreviews";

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

test("the confirmation's cases: a course or a single class, paid with its receipt or invoiced (legacy)", async () => {
  const text = async (variant: string) =>
    (await renderEmailPreview({ email: "booking-confirmation", locale: "sv", variant }, ENVELOPE))
      .text;

  expect(await text("course-paid")).toContain("Kvittonummer: SBS-2027-0001");
  expect(await text("course-paid")).toContain("Betalsätt: Swish");
  expect(await text("course-paid")).toContain("6 veckor");
  expect(await text("course-invoiced")).toContain("Fakturan kommer från mig");
  expect(await text("single-paid")).toContain("Tisdag 29 december 2026 18:00–19:15");
  expect(await text("single-paid")).toContain("varav moms (6 %)");
  for (const variant of ["course-paid", "single-paid", "course-invoiced", "single-invoiced"]) {
    expect(await text(variant)).not.toMatch(/bankgiro/i);
  }
});

test("the notification of a booking made without an email says where it is confirmed", async () => {
  const email = await renderEmailPreview(
    { email: "booking-notification", locale: "sv", variant: "no-email" },
    ENVELOPE,
  );
  expect(email.text).toContain("E-post: –");
  expect(email.text).toContain("bokningens egen sida");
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
