import { expect, test } from "vitest";
import { buildReceipt, openedReceipt } from "../src/receipts";
import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderReceiptEmail,
} from "./bookingEmail";
import type { BookingEmailContext, ReceiptEmailContext } from "./bookingEmail";

const BOOKING_URL = "https://strongbysofie.se/booking/TOKEN";

function context(overrides: Partial<BookingEmailContext["booking"]> = {}): BookingEmailContext {
  return {
    booking: {
      amountSek: 1650,
      details: {
        babyAge: "4 månader",
        experience: "new",
        instagramHandle: null,
        joinGroupChat: true,
        note: "Hej <b>Sofie</b> & co",
      },
      locale: "sv",
      participant: { email: "anna@example.com", name: "Anna <Andersson>", phone: "+46701234567" },
      reference: "SBS7KQ2MXHP",
      sessionIds: ["thu", "tue"],
      ...overrides,
    },
    bookingUrl: BOOKING_URL,
    course: {
      kind: "mammatraning",
      sessions: [
        {
          endTime: "11:00",
          id: "tue",
          note: { en: "Mums only", sv: "Bara mammor" },
          startTime: "10:00",
          weekday: 2,
        },
        { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
      ],
      startDate: "2027-01-19",
      title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 6,
    },
  };
}

test("the confirmation says the same in HTML and in plain text, days in the order chosen", () => {
  const email = renderBookingConfirmationEmail(context(), "[Preview] ");

  expect(email.subject).toMatch(/^\[Preview\] .*Mammaträning vår/);
  for (const body of [email.text, email.html]) {
    expect(body.indexOf("Torsdagar 10:00–11:00")).toBeGreaterThan(-1);
    expect(body.indexOf("Tisdagar 10:00–11:00 (Bara mammor)")).toBeGreaterThan(
      body.indexOf("Torsdagar 10:00–11:00"),
    );
    for (const expected of [
      "19 januari 2027",
      "6 veckor",
      "Barkgatan 9",
      "1 650,00 kr",
      "SBS7KQ2MXHP",
    ]) {
      expect(body).toContain(expected);
    }
  }
  // Without a handle, the group chat is promised without naming one.
  expect(email.text).toContain("gruppchatten");
  expect(email.text).not.toContain("@");
  expect(
    renderBookingConfirmationEmail(
      context({ details: { ...context().booking.details, joinGroupChat: false } }),
      "",
    ).text,
  ).not.toContain("gruppchatten");
});

test("only the women's class is confirmed as being without babies", () => {
  const mamma = context();
  const women: BookingEmailContext = {
    booking: mamma.booking,
    bookingUrl: BOOKING_URL,
    course: { ...mamma.course, kind: "tjejtraning" },
  };
  const english = (from: BookingEmailContext): BookingEmailContext => ({
    booking: { ...from.booking, locale: "en" },
    bookingUrl: from.bookingUrl,
    course: from.course,
  });

  expect(renderBookingConfirmationEmail(women, "").text).toContain("utan bebis");
  expect(renderBookingConfirmationEmail(english(women), "").text).toContain("without your baby");
  expect(renderBookingConfirmationEmail(mamma, "").text).not.toContain("utan bebis");
  expect(renderBookingConfirmationEmail(mamma, "").text).toContain("Bebisar är alltid välkomna");
  expect(renderBookingConfirmationEmail(english(mamma), "").text).not.toContain(
    "without your baby",
  );
});

test("what a participant typed is escaped in HTML", () => {
  const notification = renderBookingNotificationEmail(
    { adminUrl: "https://strongbysofie.se/admin", context: context() },
    "",
  );

  expect(notification.html).toContain("Anna &lt;Andersson&gt;");
  expect(notification.html).toContain("Hej &lt;b&gt;Sofie&lt;/b&gt; &amp; co");
  expect(notification.html).not.toContain("<b>Sofie</b>");
  expect(notification.text).toContain("Hej <b>Sofie</b> & co");
  expect(notification.text).toContain("https://strongbysofie.se/admin");
});

test("the receipt email prints the receipt in the participant's language", () => {
  const stored = buildReceipt({
    amountSek: 1650,
    bookingReference: "SBS7KQ2MXHP",
    buyerName: "Anna Andersson",
    course: context().course,
    issuedAt: Date.UTC(2027, 0, 14, 9),
    number: "SBS-2027-0001",
    payment: { method: "bankgiro", paidOn: "2027-01-12" },
    seller: {
      addressLines: ["Exempelgatan 1", "211 00 Malmö"],
      approvedForFSkatt: true,
      name: "Sofie Exempelsson",
      organisationNumberEncrypted: "v1.sealed.text",
      vat: { registered: false },
    },
    sessionIds: ["tue"],
    sessionsPerWeek: 1,
  });
  const receipt = openedReceipt({ organisationNumber: "900101-9802", receipt: stored });
  const participant: ReceiptEmailContext["participant"] = {
    email: "anna@example.com",
    name: "Anna Andersson",
  };

  const bookingUrl = BOOKING_URL;
  const sv = renderReceiptEmail({ bookingUrl, locale: "sv", participant, receipt }, "");
  const en = renderReceiptEmail({ bookingUrl, locale: "en", participant, receipt }, "[Preview] ");
  // Both link to the booking's own page.
  for (const body of [sv.text, sv.html, en.text, en.html]) {
    expect(body).toContain(BOOKING_URL);
  }

  expect(sv.subject).toContain("SBS-2027-0001");
  expect(en.subject).toMatch(/^\[Preview\] .*SBS-2027-0001/);
  for (const body of [sv.text, sv.html]) {
    for (const expected of [
      "Kvitto",
      "SBS-2027-0001",
      "900101-9802",
      "Sofie Exempelsson",
      "12 januari 2027",
    ]) {
      expect(body).toContain(expected);
    }
    expect(body).not.toContain("v1.sealed.text");
  }
  expect(sv.html).toContain("<table");
  expect(en.text).toContain("Receipt");
  expect(en.text).toContain("12 January 2027");
});
