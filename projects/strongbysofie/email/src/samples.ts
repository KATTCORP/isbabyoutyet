/**
 * Made-up inputs for React Email's preview server (`pnpm dev`, `emails/`)
 * and the render tests. Formatted by hand the way the backend formats them;
 * the admin's email preview builds its own through the backend instead.
 * Nobody here is real, and organisation number `000000-0000` is nobody's.
 */
import type { EmailRow } from "./content";
import type {
  BookingConfirmationEmailInput,
  BookingNotificationEmailInput,
  CalendarLinks,
  PasswordResetEmailInput,
  ReceiptEmailInput,
  ReceiptLayout,
} from "./emails";

const SITE_URL = "http://localhost:3004";
const BOOKING_URL = `${SITE_URL}/booking/preview-token`;
/** The spring mammaträning's calendar links start here. */
export const SAMPLE_CALENDAR_URL = `${SITE_URL}/calendar/mammatraning-var-2027`;

/** Both days of the spring mammaträning, in Swedish. */
const SAMPLE_CALENDAR: CalendarLinks = {
  ics: `${SAMPLE_CALENDAR_URL}.ics?sessions=tue,thu&lang=sv`,
};

/** A receipt as the backend lays it out, paid with Swish. */
const SAMPLE_RECEIPT_LAYOUT: ReceiptLayout = {
  heading: "Kvitto",
  note: "Det här mejlet är ditt kvitto. Spara eller skriv ut det om du vill söka friskvårdsbidrag hos din arbetsgivare. 💛",
  rows: [
    ["Kvittonummer", "SBS-2027-0001"],
    ["Kvittodatum", "12 januari 2027"],
    ["Säljare", "Sofie Exempelsson (demo)\nExempelgatan 1\n211 00 Malmö"],
    ["Organisationsnummer", "000000-0000"],
    ["F-skatt", "Godkänd för F-skatt"],
    ["Köpare", "Anna Andersson"],
    [
      "Avser",
      "Mammaträning: Mammaträning vår\nStart 19 januari 2027, 6 veckor\nTisdagar 10:00–11:00\nTorsdagar 10:00–11:00\n12 pass (2 per vecka)",
    ],
    ["Belopp", "1 650,00 kr"],
    ["Moms", "Ingen moms debiteras"],
    ["Betalningsdatum", "12 januari 2027"],
    ["Betalsätt", "Swish"],
    ["Swish-referens", "1E2FC19E5E5E4E18916609B7F8911C12"],
    ["Bokningsnummer", "Q2MXHP"],
  ],
};

export const SAMPLE_CONFIRMATION: BookingConfirmationEmailInput = {
  amount: "1 650,00 kr",
  bookingUrl: BOOKING_URL,
  calendar: SAMPLE_CALENDAR,
  courseKind: "mammatraning",
  courseTitle: "Mammaträning vår",
  days: ["Tisdagar 10:00–11:00 (Bara mammor)", "Torsdagar 10:00–11:00"],
  firstName: "Anna",
  instagramHandle: "anna.tranar",
  locale: "sv",
  payment: { kind: "paid", receipt: SAMPLE_RECEIPT_LAYOUT },
  place: "Malmö Muay Thai, Barkgatan 9, Malmö",
  reference: "Q2MXHP",
  schedule: { start: "19 januari 2027", weeks: 6 },
  siteUrl: SITE_URL,
  subjectPrefix: "",
};

export const SAMPLE_NOTIFICATION: BookingNotificationEmailInput = {
  adminUrl: `${SITE_URL}/admin`,
  amount: "1 650,00 kr",
  babyAge: "4 månader",
  bookingLocale: "sv",
  contact: { confirmation: "delivered", email: "anna.andersson@example.com", kind: "email" },
  courseKind: "mammatraning",
  courseTitle: "Mammaträning vår",
  days: ["Tisdagar 10:00–11:00 (Bara mammor)", "Torsdagar 10:00–11:00"],
  health: "Lite ont i ena axeln sedan förlossningen.",
  instagramHandle: "anna.tranar",
  name: "Anna Andersson",
  reference: "Q2MXHP",
  singleClass: false,
  siteUrl: SITE_URL,
  subjectPrefix: "",
};

/** An invoiced (legacy) booking an admin marked paid: the only receipt email left. */
export const SAMPLE_RECEIPT: ReceiptEmailInput = {
  bookingUrl: BOOKING_URL,
  calendar: SAMPLE_CALENDAR,
  firstName: "Anna",
  locale: "sv",
  receipt: {
    ...SAMPLE_RECEIPT_LAYOUT,
    rows: SAMPLE_RECEIPT_LAYOUT.rows.flatMap((row): Array<EmailRow> => {
      if (row[0] === "Swish-referens") {
        return [];
      }
      return [row[0] === "Betalsätt" ? ["Betalsätt", "Bankgiro"] : row];
    }),
  },
  receiptNumber: "SBS-2027-0001",
  siteUrl: SITE_URL,
  subjectPrefix: "",
};

export const SAMPLE_PASSWORD_RESET: PasswordResetEmailInput = {
  locale: "sv",
  resetUrl: `${SITE_URL}/auth/reset-password?token=preview`,
  siteUrl: SITE_URL,
  subjectPrefix: "",
};
