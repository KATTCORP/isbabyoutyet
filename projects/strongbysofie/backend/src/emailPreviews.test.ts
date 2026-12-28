import type { EmailEnvelope } from "@strongbysofie/email";
import { expect, test } from "vitest";
import {
  EMAIL_PREVIEWS,
  EMAIL_PREVIEW_IDS,
  EMAIL_PREVIEW_VATS,
  previewShowsVat,
  previewVariant,
  previewVat,
} from "./emailPreviewCatalog";
import type { EmailPreviewId } from "./emailPreviewCatalog";
import { renderEmailPreview } from "./emailPreviews";

const ENVELOPE: EmailEnvelope = { siteUrl: "http://localhost:3004", subjectPrefix: "" };

test("every email renders in every case and both languages, with the site's links", async () => {
  for (const email of EMAIL_PREVIEW_IDS) {
    for (const variant of EMAIL_PREVIEWS[email]) {
      for (const locale of ["sv", "en"] as const) {
        for (const vat of EMAIL_PREVIEW_VATS) {
          const rendered = await renderEmailPreview({ email, locale, variant, vat }, ENVELOPE);
          expect(rendered.subject.length).toBeGreaterThan(0);
          expect(rendered.html).toContain("http://localhost:3004/email/logo-on-black@2x.png");
          expect(rendered.text).toContain("http://localhost:3004/");
        }
      }
    }
  }
});

test("the confirmation's cases: a course or a single class, with payment details or without", async () => {
  const text = async (variant: string) =>
    (
      await renderEmailPreview(
        { email: "booking-confirmation", locale: "sv", variant, vat: "" },
        ENVELOPE,
      )
    ).text;

  expect(await text("course-payment")).toContain(
    "Betala 1 650 kr till bankgiro 000-0000 eller Swish 070-174 06 99 senast 22 januari 2027",
  );
  expect(await text("course-payment")).toContain("6 veckor");
  expect(await text("course-pay-later")).toContain("Jag mejlar dig separat om hur du betalar");
  expect(await text("single-payment")).toContain("Tisdag 29 december 2026 18:00–19:15");
  expect(await text("single-payment")).toContain("senast 26 december 2026");
  expect(await text("single-pay-later")).not.toContain("bankgiro");
});

test("the notification is Swedish whatever the language, which then says how the participant booked", async () => {
  const en = await renderEmailPreview(
    { email: "booking-notification", locale: "en", variant: "single", vat: "" },
    ENVELOPE,
  );
  expect(en.subject).toBe("Ny bokning: Anna Andersson, Mellandagspass");
  expect(en.text).toContain("Språk: Engelska");
  expect(en.text).toContain("http://localhost:3004/admin");
});

test("the receipt's cases: a course or a single class, each from a seller with or without VAT", async () => {
  const receipt = async (variant: string, vat: string) =>
    await renderEmailPreview({ email: "receipt", locale: "sv", variant, vat }, ENVELOPE);

  const course = await receipt("course", "registered");
  expect(course.text).toContain("Organisationsnummer: 000000-0000\nMomsreg.nr: SE000000000001");
  expect(course.text).toContain("varav moms (6%): 93,40 kr (1 556,60 kr exkl. moms)");
  expect(course.text).not.toContain("Ingen moms");
  const courseWithout = await receipt("course", "unregistered");
  expect(courseWithout.text).toContain("Moms: Ingen moms debiteras");
  expect(courseWithout.text).not.toMatch(/Momsreg\.nr|varav moms/);

  const single = await receipt("single", "registered");
  expect(single.text).toContain("varav moms (6%): 8,49 kr");
  expect(single.text).toContain("Momsreg.nr: SE000000000001");
  expect(single.subject).toBe("Ditt kvitto 2026-013");
  expect((await receipt("single", "unregistered")).text).toContain("Ingen moms debiteras");
  // With VAT is the default, as for any unknown value.
  expect((await receipt("single", "nonsense")).text).toEqual(single.text);
});

test("the confirmation and the notification say whether the price includes VAT, in both cases", async () => {
  const text = async (request: {
    email: EmailPreviewId;
    locale: "en" | "sv";
    variant: string;
    vat: string;
  }) => (await renderEmailPreview(request, ENVELOPE)).text;

  for (const variant of EMAIL_PREVIEWS["booking-confirmation"]) {
    expect(
      await text({ email: "booking-confirmation", locale: "sv", variant, vat: "registered" }),
    ).toMatch(/Pris: [\d ]+ kr\n {6}Inkl\. 6% moms\n/);
    expect(
      await text({ email: "booking-confirmation", locale: "en", variant, vat: "unregistered" }),
    ).toMatch(/Price: SEK [\d,]+\n {7}No VAT added\n/);
  }
  for (const variant of EMAIL_PREVIEWS["booking-notification"]) {
    expect(
      await text({ email: "booking-notification", locale: "sv", variant, vat: "registered" }),
    ).toContain("Inkl. 6% moms");
    expect(
      await text({ email: "booking-notification", locale: "sv", variant, vat: "unregistered" }),
    ).toContain("Ingen moms tillkommer");
  }
});

test("an unknown case shows the email's first, and an unknown VAT case the seller with VAT", () => {
  expect(previewVariant({ email: "receipt", variant: "nonsense" })).toBe("course");
  expect(previewVariant({ email: "receipt", variant: "single" })).toBe("single");
  expect(previewVat("unregistered")).toBe("unregistered");
  expect(previewVat("")).toBe("registered");
});

test("the confirmation and the receipt previews link the booked days to a calendar", async () => {
  for (const email of ["booking-confirmation", "receipt"] as const) {
    const { text } = await renderEmailPreview(
      {
        email,
        locale: "en",
        variant: email === "receipt" ? "course" : "course-payment",
        vat: "registered",
      },
      ENVELOPE,
    );
    expect(text).toContain(
      "Open in your calendar: http://localhost:3004/calendar/mammatraning-var-2027.ics?sessions=",
    );
    expect(text).not.toContain("/google/");
  }
});

test("only the emails that print a price offer the VAT choice: not the password reset or the free place", async () => {
  expect(EMAIL_PREVIEW_IDS.filter((email) => previewShowsVat(email))).toEqual([
    "booking-confirmation",
    "booking-notification",
    "receipt",
  ]);
  const single = await renderEmailPreview(
    { email: "free-booking", locale: "sv", variant: "single", vat: "" },
    ENVELOPE,
  );
  expect(single.subject).toContain("Du är med, jag bjuder");
  expect(single.text).toContain("Dag: Tisdag 29 december 2026");
  expect(single.text).not.toContain(" kr");
});
