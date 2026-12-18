import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import type { EmailEnvelope } from "@strongbysofie/email";
import { expect, test } from "vitest";
import { confirmationEmailInput, notificationEmailInput, receiptEmailInput } from "./emailInputs";
import type { BookingEmailContext, ReceiptEmailContext } from "./emailInputs";
import { buildReceipt, openedReceipt, receiptView } from "./receipts";
import type { Receipt } from "./receipts";

/** The course's id: the emails' calendar links name it, not the slug, so they outlive a rename. */
const COURSE_ID = "j57c0ur5e1d";
const BOOKING_URL = "https://strongbysofie.se/booking/TOKEN";
const PRODUCTION: EmailEnvelope = { siteUrl: "https://strongbysofie.se", subjectPrefix: "" };
const PREVIEW: EmailEnvelope = { siteUrl: "https://preview.example", subjectPrefix: "[Preview] " };

async function confirmation(booking: BookingEmailContext, envelope: EmailEnvelope = PRODUCTION) {
  return await renderBookingConfirmationEmail(confirmationEmailInput(booking, envelope));
}

const COURSE: BookingEmailContext["course"] = {
  id: COURSE_ID,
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
};

/** The receipt of the booking in `context()`, paid with Swish or marked paid by hand. */
function receiptFor(payment: Receipt["payment"]) {
  const stored = buildReceipt({
    amountSek: 1650,
    bookingReference: "Q2MXHP",
    buyerName: "Anna Andersson",
    course: COURSE,
    issuedAt: Date.UTC(2027, 0, 14, 9),
    number: "SBS-2027-0001",
    payment,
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
  return openedReceipt({ organisationNumber: "900101-9802", receipt: stored });
}

const SWISH_RECEIPT = receiptFor({
  method: "swish",
  paidOn: "2027-01-12",
  paymentReference: "1E2FC19E5E5E4E18916609B7F8911C12",
});

function context(overrides: Partial<BookingEmailContext["booking"]> = {}): BookingEmailContext {
  return {
    booking: {
      amountSek: 1650,
      details: {
        babyAge: "4 månader",
        health: "Hej <b>Sofie</b> & co",
        instagramHandle: "anna.tranar",
      },
      locale: "sv",
      participant: {
        contact: { email: "anna@example.com", kind: "email" },
        name: "Anna <Andersson>",
      },
      reference: "Q2MXHP",
      sessionIds: ["thu", "tue"],
      ...overrides,
    },
    bookingUrl: BOOKING_URL,
    course: COURSE,
    payment: { kind: "paid", receipt: SWISH_RECEIPT },
  };
}

test("the confirmation says the same in HTML and in plain text, days in the order chosen", async () => {
  const email = await confirmation(context(), PREVIEW);

  expect(email.subject).toMatch(/^\[Preview\] .*Mammaträning vår/);
  for (const body of [email.text, email.html]) {
    expect(body.indexOf("Torsdagar 10:00–11:00")).toBeGreaterThan(-1);
    expect(body.indexOf("Tisdagar 10:00–11:00 (Bara mammor)")).toBeGreaterThan(
      body.indexOf("Torsdagar 10:00–11:00"),
    );
    for (const expected of ["19 januari 2027", "6 veckor", "Barkgatan 9", "1 650 kr", "Q2MXHP"]) {
      expect(body).toContain(expected);
    }
  }
  // A handle given means Sofie adds them to the group chat; none, and it isn't mentioned.
  expect(email.text).toContain("Jag lägger till dig (@anna.tranar) i gruppchatten");
  const noHandle = await confirmation(
    context({ details: { ...context().booking.details, instagramHandle: null } }),
  );
  expect(noHandle.text).not.toContain("gruppchatten");
});

test("the confirmation links exactly the days booked to a calendar, in the order chosen and their language", async () => {
  const sv = await confirmation(context());
  const site = `https://strongbysofie.se/calendar/${COURSE_ID}`;
  const ics = `${site}.ics?sessions=thu,tue&lang=sv`;
  // One link with every booked day, in the order chosen: no Google link per day.
  expect(sv.text).toContain(`Öppna i kalendern: ${ics}`);
  expect(sv.html).toContain(`href="${ics.replace("&", "&amp;")}"`);
  expect(sv.text).not.toContain("/google/");

  const tuesdayOnly = await confirmation(context({ locale: "en", sessionIds: ["tue"] }), PREVIEW);
  expect(tuesdayOnly.text).toContain(
    `Open in your calendar: https://preview.example/calendar/${COURSE_ID}.ics?sessions=tue&lang=en`,
  );
});

test("a paid booking's confirmation carries its receipt, with Swish's reference, and no way to pay", async () => {
  const email = await confirmation(context());
  for (const body of [email.text, email.html]) {
    for (const expected of ["Kvitto", "SBS-2027-0001", "1E2FC19E5E5E4E18916609B7F8911C12"]) {
      expect(body).toContain(expected);
    }
    expect(body).not.toContain("v1.sealed.text");
  }
  expect(email.text).toContain("Betalsätt: Swish");
  expect(email.text).not.toMatch(/bankgiro|Fakturan kommer/i);
});

test("an invoiced (legacy) booking's confirmation says the invoice comes by email", async () => {
  const email = await confirmation({ ...context(), payment: { kind: "invoiced" } });
  expect(email.text).toContain("Fakturan kommer från mig i ett separat mejl");
  expect(email.text).not.toMatch(/Kvittonummer|bankgiro/i);
});

test("only the women's class is confirmed as being without babies", async () => {
  const mamma = context();
  const women: BookingEmailContext = { ...mamma, course: { ...mamma.course, kind: "tjejtraning" } };
  const english = (from: BookingEmailContext): BookingEmailContext => ({
    ...from,
    booking: { ...from.booking, locale: "en" },
  });

  expect((await confirmation(women)).text).toContain("utan bebis");
  expect((await confirmation(english(women))).text).toContain("without your baby");
  expect((await confirmation(mamma)).text).not.toContain("utan bebis");
  expect((await confirmation(mamma)).text).toContain("Bebisar är alltid välkomna");
  expect((await confirmation(english(mamma))).text).not.toContain("without your baby");
});

test("the admins' notification of a booking without an email says so, and where it is confirmed", async () => {
  const facts = context({ participant: { contact: { kind: "none" }, name: "Anna Andersson" } });
  const notification = await renderBookingNotificationEmail(
    notificationEmailInput(
      { adminUrl: "https://strongbysofie.se/admin", confirmation: "noEmail", context: facts },
      PRODUCTION,
    ),
  );
  expect(notification.text).toContain("E-post: –");
  expect(notification.text).toContain("bokningens egen sida");
});

test("what a participant typed is escaped in HTML", async () => {
  const notification = await renderBookingNotificationEmail(
    notificationEmailInput(
      {
        adminUrl: "https://strongbysofie.se/admin",
        confirmation: "delivered",
        context: context(),
      },
      PRODUCTION,
    ),
  );

  expect(notification.html).toContain("Anna &lt;Andersson&gt;");
  expect(notification.html).toContain("Hej &lt;b&gt;Sofie&lt;/b&gt; &amp; co");
  expect(notification.html).not.toContain("<b>Sofie</b>");
  expect(notification.text).toContain("Hälsa och skador: Hej <b>Sofie</b> & co");
  expect(notification.text).toContain("Instagram: @anna.tranar");
  expect(notification.text).toContain("Bebisens ålder: 4 månader");
  expect(notification.text).toContain("https://strongbysofie.se/admin");
});

test("the receipt email prints the receipt in the participant's language", async () => {
  const receipt = receiptFor({ method: "legacyManual", paidOn: "2027-01-12", via: "bankgiro" });
  const participantName = "Anna Andersson";

  const bookingUrl = BOOKING_URL;
  const calendar: ReceiptEmailContext["calendar"] = {
    courseRef: COURSE_ID,
    sessions: [{ id: "tue", weekday: 2 }],
  };
  const sv = await renderReceiptEmail(
    receiptEmailInput({ bookingUrl, calendar, locale: "sv", participantName, receipt }, PRODUCTION),
  );
  const en = await renderReceiptEmail(
    receiptEmailInput(
      { bookingUrl, calendar: null, locale: "en", participantName, receipt },
      PREVIEW,
    ),
  );
  // The day booked, in the participant's language; a course gone from the site gets no links.
  expect(sv.text).toContain(
    `Öppna i kalendern: https://strongbysofie.se/calendar/${COURSE_ID}.ics?sessions=tue&lang=sv`,
  );
  expect(en.text).not.toContain("/calendar/");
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
  // Every row of the receipt, as `receiptView` makes it, is in both versions: nothing dropped.
  for (const [label, value] of receiptView(receipt, "sv").rows) {
    expect(sv.text).toContain(`${label}: ${value.split("\n")[0] ?? ""}`);
    for (const line of value.split("\n")) {
      expect(sv.html).toContain(line);
    }
  }
  for (const expected of ["Godkänd för F-skatt", "Ingen moms debiteras", "Köpare", "Säljare"]) {
    expect(sv.text).toContain(expected);
  }
  expect(en.text).toContain("Receipt");
  expect(en.text).toContain("12 January 2027");
});
