import { expect, test } from "vitest";
import type { NotificationConfirmation } from "./emails";
import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderPasswordResetEmail,
  renderReceiptEmail,
} from "./render";
import {
  SAMPLE_CALENDAR_URL,
  SAMPLE_CONFIRMATION,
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

test("a paid booking's confirmation carries its receipt, and says nothing of paying", async () => {
  const email = await renderBookingConfirmationEmail(SAMPLE_CONFIRMATION);

  for (const body of [email.text, visibleText(email.html)]) {
    expect(body).toContain("Tack för din betalning, din plats är bokad!");
    expect(body).toContain("Kvitto");
    expect(body).toContain("SBS-2027-0001");
    expect(body).toContain("1E2FC19E5E5E4E18916609B7F8911C12");
    expect(body).not.toMatch(/bankgiro|Fakturan kommer|betala så snart/i);
  }
});

test("an invoiced (legacy) booking's confirmation says the invoice comes by email", async () => {
  const email = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    payment: { kind: "invoiced" },
  });

  for (const body of [email.text, visibleText(email.html)]) {
    expect(body).toContain("Fakturan kommer från mig i ett separat mejl");
    expect(body).not.toContain("Kvittonummer");
    expect(body).not.toContain("bankgiro");
  }
});

test("a single class is named by its date, and the women's class says it is without babies", async () => {
  const email = await renderBookingConfirmationEmail({
    ...SAMPLE_CONFIRMATION,
    courseKind: "tjejtraning",
    days: ["Tisdag 29 december 2026 18:00–19:15"],
    instagramHandle: null,
    // The sample receipt is of a six-week course.
    payment: { kind: "invoiced" },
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
  expect(email.text).toContain(`hittar du i admin: ${SAMPLE_NOTIFICATION.adminUrl}`);
  expect(links(email.html)).toContain(SAMPLE_NOTIFICATION.adminUrl);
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
      contact: {
        // SAFETY: Object.entries of `lines`, whose keys are exactly the statuses.
        confirmation: confirmation as NotificationConfirmation,
        email: "anna.andersson@example.com",
        kind: "email",
      },
    });
    expect(email.text).toContain(line);
    expect(visibleText(email.html)).toContain(line);
  }
});

test("the admins' notification of a booking without an email says where it is confirmed", async () => {
  const email = await renderBookingNotificationEmail({
    ...SAMPLE_NOTIFICATION,
    contact: { kind: "none" },
  });
  expect(email.text).toContain("E-post: –");
  expect(email.text).toContain("bokningens egen sida");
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

  expect(email.subject).toBe("Ditt kvitto SBS-2027-0001");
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
  expect(english.subject).toBe("Your receipt SBS-2027-0001");
  expect(english.text).toContain("Hi Anna!");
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
