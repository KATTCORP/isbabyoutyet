import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderFreeBookingEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import type { EmailEnvelope } from "@strongbysofie/email";
import { expect, test } from "vitest";
import {
  confirmationEmailInput,
  freeBookingEmailInput,
  notificationEmailInput,
  receiptEmailInput,
} from "./emailInputs";
import type { BookingEmailContext, FreeEmailContext, ReceiptEmailContext } from "./emailInputs";
import type { SellerPayment } from "./payment";
import { buildReceipt, openedReceipt, receiptView } from "./receipts";

/** The course's id: the emails' calendar links name it, not the slug, so they outlive a rename. */
const COURSE_ID = "j57c0ur5e1d";
const BOOKING_URL = "https://strongbysofie.se/booking/TOKEN";
const PRODUCTION: EmailEnvelope = { siteUrl: "https://strongbysofie.se", subjectPrefix: "" };
const PREVIEW: EmailEnvelope = { siteUrl: "https://preview.example", subjectPrefix: "[Preview] " };

async function confirmation(booking: BookingEmailContext, envelope: EmailEnvelope = PRODUCTION) {
  return await renderBookingConfirmationEmail(confirmationEmailInput(booking, envelope));
}

function context(overrides: Partial<BookingEmailContext["booking"]> = {}): BookingEmailContext {
  return {
    booking: {
      amountSek: 1650,
      // 12 January 2027, in the morning in Stockholm.
      createdAt: Date.UTC(2027, 0, 12, 9, 30),
      details: {
        babyAge: "4 månader",
        health: "Hej <b>Sofie</b> & co",
        instagramHandle: "anna.tranar",
      },
      locale: "sv",
      participant: { email: "anna@example.com", name: "Anna <Andersson>" },
      reference: "Q2MXHP",
      sessionIds: ["thu", "tue"],
      ...overrides,
    },
    bookingUrl: BOOKING_URL,
    course: {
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
    },
    payment: null,
    vat: null,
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

test("with no bankgiro or Swish saved, the confirmation says how to pay comes by email", async () => {
  const nowhere: SellerPayment = { bankgiro: null, swish: null, termsDays: 10 };
  for (const payment of [null, nowhere]) {
    const email = await confirmation({ ...context(), payment });
    expect(email.text).toContain("Jag mejlar dig separat om hur du betalar");
    // No instructions: "Betala 1 650 kr till …".
    expect(email.text).not.toMatch(/betala |bankgiro|swish/i);
  }
});

test("with a bankgiro and Swish saved, the confirmation says what to pay, where, with what and by when", async () => {
  const email = await confirmation({
    ...context(),
    payment: { bankgiro: "5050-1055", swish: "123 123 45 67", termsDays: 10 },
  });
  // Ten days from the day of booking, marked with the booking reference.
  const said =
    "Betala 1 650 kr till bankgiro 5050-1055 eller Swish 123 123 45 67 senast 22 januari 2027, och märk betalningen med Q2MXHP";
  expect(email.text).toContain(said);
  expect(email.html).toContain("5050-1055");
  expect(email.html).toContain("22 januari 2027");
  expect(email.text).not.toContain("Jag mejlar dig separat om hur du betalar");

  const english = await confirmation({
    ...context({ locale: "en" }),
    payment: { bankgiro: null, swish: "070-174 06 99", termsDays: 30 },
  });
  expect(english.text).toContain(
    "Pay SEK 1,650 to Swish 070-174 06 99 by 11 February 2027, and mark the payment with Q2MXHP",
  );
  expect(english.text).not.toContain("bankgiro");
});

test("the price says whether it includes VAT, as the course pages do, and nothing before the seller details are saved", async () => {
  const notification = async (vat: BookingEmailContext["vat"]) =>
    await renderBookingNotificationEmail(
      notificationEmailInput(
        {
          adminUrl: "https://strongbysofie.se/admin",
          confirmation: "delivered",
          context: { ...context(), vat },
        },
        PRODUCTION,
      ),
    );
  const registered: BookingEmailContext["vat"] = { ratePercent: 6, registered: true };

  const sv = await confirmation({ ...context(), vat: registered });
  expect(sv.text).toContain("Pris: 1 650 kr\n      Inkl. 6% moms\n");
  expect(sv.html).toContain("Inkl. 6% moms");
  const en = await confirmation({ ...context({ locale: "en" }), vat: registered });
  expect(en.text).toContain("Price: SEK 1,650\n       Incl. 6% VAT\n");
  const halfRate = await confirmation({
    ...context(),
    vat: { ratePercent: 6.5, registered: true },
  });
  expect(halfRate.text).toContain("Inkl. 6,5% moms");

  const none = await confirmation({ ...context(), vat: { registered: false } });
  expect(none.text).toContain("Pris: 1 650 kr\n      Ingen moms tillkommer\n");
  const noneEn = await confirmation({ ...context({ locale: "en" }), vat: { registered: false } });
  expect(noneEn.text).toContain("Price: SEK 1,650\n       No VAT added\n");

  const unknown = await confirmation(context());
  expect(unknown.text).toContain("Pris: 1 650 kr\nBokningsnummer");
  expect(unknown.text).not.toMatch(/moms|VAT/);

  // The admins' notification says the same, in Swedish.
  expect((await notification(registered)).text).toContain(
    "Belopp: 1 650 kr\n        Inkl. 6% moms",
  );
  expect((await notification({ registered: false })).text).toContain("Ingen moms tillkommer");
  expect((await notification(null)).text).not.toContain("moms");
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
  const stored = buildReceipt({
    amountSek: 1650,
    bookingReference: "Q2MXHP",
    buyerName: "Anna Andersson",
    course: context().course,
    issuedAt: Date.UTC(2027, 0, 14, 9),
    number: "2027-001",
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
  const calendar: ReceiptEmailContext["calendar"] = {
    courseRef: COURSE_ID,
    sessions: [{ id: "tue", weekday: 2 }],
  };
  const sv = await renderReceiptEmail(
    receiptEmailInput({ bookingUrl, calendar, locale: "sv", participant, receipt }, PRODUCTION),
  );
  const en = await renderReceiptEmail(
    receiptEmailInput({ bookingUrl, calendar: null, locale: "en", participant, receipt }, PREVIEW),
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

  expect(sv.subject).toContain("2027-001");
  expect(en.subject).toMatch(/^\[Preview\] .*2027-001/);
  for (const body of [sv.text, sv.html]) {
    for (const expected of [
      "Kvitto",
      "2027-001",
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
  // Not VAT-registered: no VAT number.
  expect(sv.text).not.toContain("Momsreg.nr");
});

test("a VAT-registered seller's receipt email has the VAT and her VAT number", async () => {
  const stored = buildReceipt({
    amountSek: 1650,
    bookingReference: "Q2MXHP",
    buyerName: "Anna Andersson",
    course: context().course,
    issuedAt: Date.UTC(2027, 0, 14, 9),
    number: "2027-001",
    payment: { method: "swish", paidOn: "2027-01-12" },
    seller: {
      addressLines: ["Exempelgatan 1", "211 00 Malmö"],
      approvedForFSkatt: true,
      name: "Sofie Exempelsson",
      organisationNumberEncrypted: "v1.sealed.text",
      vat: { ratePercent: 6, registered: true },
    },
    sessionIds: ["tue", "thu"],
    sessionsPerWeek: 2,
  });
  const receipt = openedReceipt({ organisationNumber: "900101-9802", receipt: stored });
  const email = async (locale: "en" | "sv") =>
    await renderReceiptEmail(
      receiptEmailInput(
        {
          bookingUrl: BOOKING_URL,
          calendar: null,
          locale,
          participant: { email: "anna@example.com", name: "Anna Andersson" },
          receipt,
        },
        PRODUCTION,
      ),
    );

  const sv = await email("sv");
  expect(sv.text).toContain("Organisationsnummer: 900101-9802\nMomsreg.nr: SE900101980201\n");
  expect(sv.text).toContain("varav moms (6%): 93,40 kr (1 556,60 kr exkl. moms)");
  expect(sv.html).toContain("SE900101980201");
  const en = await email("en");
  expect(en.text).toContain("VAT number: SE900101980201");
  expect(en.text).toContain("of which VAT (6%): SEK 93.40 (SEK 1,556.60 excl. VAT)");
});

test("the free-place email names the days booked, with their notes, and links them while the course is on the site", async () => {
  const booking = context();
  const free: FreeEmailContext = {
    bookingUrl: BOOKING_URL,
    calendar: { courseRef: COURSE_ID, sessions: [{ id: "tue", weekday: 2 }] },
    course: booking.course,
    locale: "sv",
    participant: { email: "anna@example.com", name: "Anna Andersson" },
    reference: "Q2MXHP",
    sessionIds: ["tue"],
  };
  const sv = await renderFreeBookingEmail(freeBookingEmailInput(free, PRODUCTION));
  const en = await renderFreeBookingEmail(
    freeBookingEmailInput({ ...free, calendar: null, locale: "en" }, PREVIEW),
  );

  expect(sv.subject).toBe("Du är med, jag bjuder: Mammaträning vår 💛");
  expect(sv.text).toContain("Hej Anna!");
  expect(sv.text).toContain("Dag: Tisdagar 10:00–11:00 (Bara mammor)");
  expect(sv.text).toContain(
    `Öppna i kalendern: https://strongbysofie.se/calendar/${COURSE_ID}.ics?sessions=tue&lang=sv`,
  );
  expect(sv.text).not.toContain("kr");
  // A course gone from the site gets no links; the booking's page is always there.
  expect(en.subject).toBe("[Preview] You're in, on me: Postnatal training, spring 💛");
  expect(en.text).toContain("Day: Tuesdays 10:00–11:00 (Mums only)");
  expect(en.text).not.toContain("/calendar/");
  expect(en.text).toContain(BOOKING_URL);
});
