import { expect, test } from "vitest";
import type { NotificationConfirmation } from "./emails";
import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderFreeBookingEmail,
  renderPasswordResetEmail,
  renderReceiptEmail,
} from "./render";
import {
  SAMPLE_CALENDAR_URL,
  SAMPLE_CONFIRMATION,
  SAMPLE_FREE_BOOKING,
  SAMPLE_NOTIFICATION,
  SAMPLE_PASSWORD_RESET,
  SAMPLE_RECEIPT,
} from "./samples";

/** The text a reader sees in the HTML: tags dropped, entities read, whitespace squeezed. */
function visibleText(html: string) {
  return html
    .replaceAll(/<head>[\s\S]*?<\/head>/g, " ")
    .replaceAll(/<br\s*\/?>/g, "\n")
    .replaceAll(/<[^>]+>/g, " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll(/(?:[ \t\u00a0\u200b\u200c\u2060\ufeff]|\u034f)+/gu, " ");
}

/** Every link in the HTML. */
function links(html: string) {
  return [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]?.replaceAll("&amp;", "&"));
}

test("the confirmation says everything in HTML and in text, and links to the booking's page", async () => {
  const email = await renderBookingConfirmationEmail(SAMPLE_CONFIRMATION);

  expect(email.subject).toBe("Du är bokad: Mammaträning vår 🥊");
  for (const body of [email.text, visibleText(email.html)]) {
    for (const expected of [
      "Hej Anna!",
      "Mammaträning vår",
      "Tisdagar 10:00–11:00 (Bara mammor)",
      "Torsdagar 10:00–11:00",
      "19 januari 2027",
      "6 veckor",
      "Malmö Muay Thai, Barkgatan 9, Malmö",
      "1 650,00 kr",
      "Q2MXHP",
      "Bebisar är alltid välkomna",
      "@anna.tranar",
      "hej@strongbysofie.se",
    ]) {
      expect(body).toContain(expected);
    }
    expect(body).not.toContain("utan bebis");
  }
  expect(email.text).toContain(SAMPLE_CONFIRMATION.bookingUrl);
  expect(links(email.html)).toContain(SAMPLE_CONFIRMATION.bookingUrl);
  expect(links(email.html)).toContain("mailto:hej@strongbysofie.se");
  expect(links(email.html)).toContain("https://www.instagram.com/sofieostrom/");
});

test("with a bankgiro and Swish, the confirmation says what to pay, where, marked with what and by when", async () => {
  const email = await renderBookingConfirmationEmail(SAMPLE_CONFIRMATION);
  const sentence =
    "Betala 1 650,00 kr till bankgiro 000-0000 eller Swish 070-174 06 99 senast 22 januari 2027, och märk betalningen med Q2MXHP";

  for (const body of [email.text, visibleText(email.html)]) {
    expect(body).toContain(sentence);
    // Prominent: pay as soon as you can; the date is the latest.
    expect(body).toMatch(/betala så snart du kan för att säkra din plats/i);
    expect(body).not.toContain("Jag mejlar dig separat om hur du betalar");
    expect(body).toContain("därifrån öppnar du Swish med allt ifyllt");
  }
  expect(email.text).toContain("Bankgiro: 000-0000");
  expect(email.text).toContain("Swish: 070-174 06 99");
});

test("with only one way to pay, it names only that one", async () => {
  const payment = SAMPLE_CONFIRMATION.payment;
  if (payment === null) {
    throw new Error("the sample has payment details");
  }
  const swishOnly = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    locale: "en",
    payment: { ...payment, bankgiro: null, dueDate: "22 January 2027" },
  });
  expect(swishOnly.text).toContain(
    "Pay 1 650,00 kr to Swish 070-174 06 99 by 22 January 2027, and mark the payment with Q2MXHP",
  );
  expect(swishOnly.text).not.toContain("Bankgiro");
  expect(swishOnly.text).toContain("it opens Swish for you with everything filled in");

  const bankgiroOnly = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    payment: { ...payment, swish: null },
  });
  expect(bankgiroOnly.text).toContain("Betala 1 650,00 kr till bankgiro 000-0000 senast");
  expect(bankgiroOnly.text).not.toContain("Swish");
});

test("without payment details, the confirmation says how to pay comes by email", async () => {
  const email = await renderBookingConfirmationEmail({ ...SAMPLE_CONFIRMATION, payment: null });

  for (const body of [email.text, visibleText(email.html)]) {
    expect(body).toContain("Jag mejlar dig separat om hur du betalar");
    expect(body).not.toMatch(/betala så snart du kan/i);
    expect(body).not.toContain("bankgiro");
  }
});

test("the price says whether it includes VAT, on the line under it, or nothing without a note", async () => {
  const registered = await renderBookingConfirmationEmail(SAMPLE_CONFIRMATION);
  const unregistered = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    vatNote: "Ingen moms tillkommer",
  });
  const unknown = await renderBookingConfirmationEmail({ ...SAMPLE_CONFIRMATION, vatNote: null });

  expect(registered.text).toContain("Pris: 1 650,00 kr\n      Inkl. 6% moms\n");
  expect(visibleText(registered.html)).toContain("Pris 1 650,00 kr\nInkl. 6% moms Bokningsnummer");
  expect(unregistered.text).toContain("Pris: 1 650,00 kr\n      Ingen moms tillkommer\n");
  expect(visibleText(unregistered.html)).toContain("Ingen moms tillkommer");
  expect(unknown.text).toContain("Pris: 1 650,00 kr\nBokningsnummer");
  expect(unknown.text).not.toContain("moms");

  const notification = await renderBookingNotificationEmail(SAMPLE_NOTIFICATION);
  expect(notification.text).toContain("Belopp: 1 650,00 kr\n        Inkl. 6% moms\n");
  const notificationWithout = await renderBookingNotificationEmail({
    ...SAMPLE_NOTIFICATION,
    vatNote: null,
  });
  expect(notificationWithout.text).not.toContain("moms");
});

test("a single class is named by its date, and the women's class says it is without babies", async () => {
  const email = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    courseKind: "tjejtraning",
    days: ["Tisdag 29 december 2026 18:00–19:15"],
    instagramHandle: null,
    schedule: null,
  });

  expect(email.text).toContain("Dag: Tisdag 29 december 2026 18:00–19:15");
  expect(email.text).not.toMatch(/Längd|Start:|veckor/);
  expect(email.text).toContain("utan bebis");
  expect(email.text).not.toContain("gruppchatten");
  // Two dates without a schedule are "Dagar", one per line.
  const twoDates = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    days: ["Tisdag 29 december 2026 18:00–19:15", "Onsdag 30 december 2026 18:00–19:15"],
    schedule: null,
  });
  expect(twoDates.text).toContain("Dagar: Tisdag 29 december 2026 18:00–19:15");

  const english = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    courseKind: "tjejtraning",
    locale: "en",
  });
  expect(english.subject).toBe("You're booked: Mammaträning vår 🥊");
  expect(english.text).toContain("without your baby");
  expect(english.text).toContain("I'll add you (@anna.tranar) to the Instagram group chat");
  expect(english.html).toContain('lang="en"');
});

test("the admins' notification says who booked what, escaped, and links to admin", async () => {
  const email = await renderBookingNotificationEmail({
    ...SAMPLE_NOTIFICATION,
    health: "Hej <b>Sofie</b> & co",
    name: "Anna <Andersson>",
  });

  expect(email.subject).toBe("Ny bokning: Anna <Andersson>, Mammaträning vår");
  expect(email.html).toContain("Anna &lt;Andersson&gt;");
  expect(email.html).not.toContain("<b>Sofie</b>");
  for (const body of [email.text, visibleText(email.html)]) {
    for (const expected of [
      "Hej <b>Sofie</b> & co",
      "anna.andersson@example.com",
      "Hälsa och skador",
      "4 månader",
      "@anna.tranar",
      "Svenska",
      "1 650,00 kr",
      "Q2MXHP",
    ]) {
      expect(body).toContain(expected);
    }
  }
  expect(email.text).toContain(`som betald i admin: ${SAMPLE_NOTIFICATION.adminUrl}`);
  expect(links(email.html)).toContain(SAMPLE_NOTIFICATION.adminUrl);
});

test("the admins' notification ends with where to turn these emails off", async () => {
  const email = await renderBookingNotificationEmail(SAMPLE_NOTIFICATION);
  const settingsUrl = `${SAMPLE_NOTIFICATION.adminUrl}/settings#notifications`;

  expect(email.text).toContain(
    `Vill du inte få de här mejlen? Stäng av dem under Inställningar: ${settingsUrl}`,
  );
  expect(visibleText(email.html)).toContain(
    "Vill du inte få de här mejlen? Stäng av dem under Inställningar",
  );
  expect(links(email.html)).toContain(settingsUrl);
});

test("the admins' notification says where the participant's confirmation is", async () => {
  const lines = {
    delivered: "Bekräftelsen är levererad till anna.andersson@example.com.",
    pending: "Bekräftelsen till anna.andersson@example.com skickas fortfarande.",
    sent: "Bekräftelsen är skickad till anna.andersson@example.com (ingen leveransrapport än).",
    undelivered: "Bekräftelsen kom inte fram till anna.andersson@example.com.",
  } as const satisfies Record<NotificationConfirmation, string>;
  for (const [confirmation, line] of Object.entries(lines)) {
    const email = await renderBookingNotificationEmail({
      ...SAMPLE_NOTIFICATION,
      // SAFETY: Object.entries of `lines`, whose keys are exactly the statuses.
      confirmation: confirmation as NotificationConfirmation,
    });
    expect(email.text).toContain(line);
    expect(visibleText(email.html)).toContain(line);
  }
});

test("the notification of a women's class or a single class leaves out what doesn't apply", async () => {
  const email = await renderBookingNotificationEmail({
    ...SAMPLE_NOTIFICATION,
    babyAge: null,
    bookingLocale: "en",
    courseKind: "tjejtraning",
    days: ["Tisdag 29 december 2026 18:00–19:15"],
    health: "",
    instagramHandle: null,
    singleClass: true,
  });

  expect(email.text).not.toContain("Bebisens ålder");
  expect(email.text).toContain("Dag: Tisdag 29 december 2026");
  expect(email.text).toContain("Instagram: –");
  expect(email.text).toContain("Hälsa och skador: –");
  expect(email.text).not.toMatch(/Telefon|Erfarenhet|Gruppchatten|Meddelande/);
  expect(email.text).toContain("Språk: Engelska");

  const noAge = await renderBookingNotificationEmail({ ...SAMPLE_NOTIFICATION, babyAge: null });
  expect(noAge.text).toContain("Bebisens ålder: –");
});

test("the receipt prints every row it is given, in order, in both versions", async () => {
  const email = await renderReceiptEmail(SAMPLE_RECEIPT);

  expect(email.subject).toBe("Ditt kvitto 2027-001");
  const html = visibleText(email.html);
  let after = 0;
  for (const [label, value] of SAMPLE_RECEIPT.receipt.rows) {
    for (const line of [label, ...value.split("\n")]) {
      const at = html.indexOf(line, after);
      expect(at).toBeGreaterThan(-1);
      after = at;
    }
    expect(email.text).toContain(`${label}: ${value.split("\n")[0] ?? ""}`);
  }
  for (const body of [email.text, html]) {
    expect(body).toContain("friskvårdsbidrag");
  }
  expect(email.text).toContain(SAMPLE_RECEIPT.bookingUrl);
  expect(links(email.html)).toContain(SAMPLE_RECEIPT.bookingUrl);

  const english = await renderReceiptEmail({ ...SAMPLE_RECEIPT, locale: "en" });
  expect(english.subject).toBe("Your receipt 2027-001");
  expect(english.text).toContain("Hi Anna!");
});

test("letting in for free says so, with the booking and no receipt, amount or seller, in both versions", async () => {
  const email = await renderFreeBookingEmail(SAMPLE_FREE_BOOKING);

  expect(email.subject).toBe("Du är med, jag bjuder: Mammaträning vår 💛");
  const html = visibleText(email.html);
  for (const body of [email.text, html]) {
    for (const expected of [
      "Hej Anna!",
      "du behöver inte betala något",
      "inget kvitto",
      "Mammaträning vår",
      "Tisdagar 10:00–11:00",
      "Q2MXHP",
    ]) {
      expect(body).toContain(expected);
    }
    for (const absent of ["Kvittonummer", "Belopp", "moms", "Säljare", " kr"]) {
      expect(body).not.toContain(absent);
    }
  }
  expect(links(email.html)).toContain(SAMPLE_FREE_BOOKING.bookingUrl);
  expect(email.text).toContain(SAMPLE_CALENDAR_URL);

  const english = await renderFreeBookingEmail({ ...SAMPLE_FREE_BOOKING, locale: "en" });
  expect(english.subject).toBe("You're in, on me: Mammaträning vår 💛");
  expect(english.text).toContain("there's nothing to pay");
  const gone = await renderFreeBookingEmail({ ...SAMPLE_FREE_BOOKING, calendar: null });
  expect(gone.text).not.toContain(SAMPLE_CALENDAR_URL);
  // One day booked is named in the singular, as the confirmation does.
  const single = await renderFreeBookingEmail({
    ...SAMPLE_FREE_BOOKING,
    days: ["Tisdag 29 december 2026 10:00–11:00"],
  });
  expect(single.text).toContain("Dag: Tisdag 29 december 2026 10:00–11:00");
  expect(email.text).toContain("Dagar: Tisdagar 10:00–11:00");
});

test("the password reset links to the reset page, escaped in HTML, in the account's language", async () => {
  const resetUrl = `http://localhost:3004/auth/reset-password?token=a&next="x"'<y>`;
  const sv = await renderPasswordResetEmail({ ...SAMPLE_PASSWORD_RESET, resetUrl });
  const en = await renderPasswordResetEmail({ ...SAMPLE_PASSWORD_RESET, locale: "en" });

  expect(sv.subject).toBe("Återställ ditt lösenord till Strong by Sofie");
  expect(sv.text).toContain(resetUrl);
  expect(sv.html).not.toContain(`href="${resetUrl}"`);
  expect(sv.html).toContain("token=a&amp;next=");
  expect(sv.text).toContain("30 minuter");
  expect(en.subject).toBe("Reset your Strong by Sofie password");
  expect(links(en.html)).toContain(SAMPLE_PASSWORD_RESET.resetUrl);
  expect(en.text).toContain("expires in 30 minutes");
});

test("only a course's own place is named: the footer names no venue", async () => {
  const elsewhere = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    place: "Folkets Park, Möllevångsgatan 1, Malmö",
  });
  const reset = await renderPasswordResetEmail(SAMPLE_PASSWORD_RESET);

  for (const body of [elsewhere.text, visibleText(elsewhere.html)]) {
    expect(body).toContain("Folkets Park, Möllevångsgatan 1, Malmö");
    expect(body).not.toContain("Barkgatan");
  }
  for (const body of [reset.text, visibleText(reset.html)]) {
    expect(body).not.toContain("Barkgatan");
  }
});

test("every email has the logo and the fonts from the site, and a preview banner only on previews", async () => {
  const siteUrl = "https://strongbysofie.se/";
  const production = await renderPasswordResetEmail({ ...SAMPLE_PASSWORD_RESET, siteUrl });
  const preview = await renderPasswordResetEmail({
    ...SAMPLE_PASSWORD_RESET,
    subjectPrefix: "[Preview] ",
  });

  expect(production.html).toContain('src="https://strongbysofie.se/email/logo-on-black@2x.png"');
  expect(production.html).toContain(
    "https://strongbysofie.se/email/fonts/barlow-condensed-latin-700-normal.woff2",
  );
  expect(production.html).toContain('alt="Strong by Sofie"');
  expect(production.html).toContain('name="color-scheme"');
  expect(production.text).toContain("https://strongbysofie.se");
  expect(production.text).not.toContain("Förhandsversion");
  expect(production.html).not.toContain("Förhandsversion");

  expect(preview.subject).toBe("[Preview] Återställ ditt lösenord till Strong by Sofie");
  expect(preview.text).toContain("Förhandsversion");
  expect(preview.html).toContain("Förhandsversion");
});

test("the confirmation and the receipt link every booked day to a calendar in one .ics, in both versions", async () => {
  const calendar = SAMPLE_CONFIRMATION.calendar;
  for (const email of [
    await renderBookingConfirmationEmail(SAMPLE_CONFIRMATION),
    await renderReceiptEmail(SAMPLE_RECEIPT),
  ]) {
    expect(email.text).toContain(
      `Lägg in dina pass i kalendern 📅\nÖppna i kalendern: ${calendar.ics}`,
    );
    expect(calendar.ics).toBe(`${SAMPLE_CALENDAR_URL}.ics?sessions=tue,thu&lang=sv`);
    expect(visibleText(email.html)).toContain("Öppna i kalendern");
    // One calendar link, no Google link per day.
    expect(links(email.html).filter((href) => href?.includes("/calendar/"))).toEqual([
      calendar.ics,
    ]);
  }
});

test("in English the same one link, and a receipt for a course gone from the site has no calendar", async () => {
  const english = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    calendar: { ics: "https://x.test/i" },
    locale: "en",
  });
  expect(english.text).toContain("Put your classes in your calendar 📅");
  expect(english.text).toContain("Open in your calendar: https://x.test/i");

  const gone = await renderReceiptEmail({ ...SAMPLE_RECEIPT, calendar: null });
  expect(gone.text).not.toContain("/calendar/");
  expect(gone.text).not.toContain("kalender");
});
