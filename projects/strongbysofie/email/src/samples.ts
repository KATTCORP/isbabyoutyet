/**
 * Made-up inputs for React Email's preview server (`pnpm dev`, `emails/`)
 * and the render tests. Formatted by hand the way the backend formats them;
 * the admin's email preview builds its own through the backend instead.
 * Nobody here is real, and bankgiro `000-0000` is nobody's. The seller is
 * VAT-registered at 6%; the tests cover one who isn't.
 */
import type {
  BookingConfirmationEmailInput,
  BookingNotificationEmailInput,
  CalendarLinks,
  FreeBookingEmailInput,
  PasswordResetEmailInput,
  ReceiptEmailInput,
} from "./emails";

const SITE_URL = "http://localhost:3004";
const BOOKING_URL = `${SITE_URL}/booking/preview-token`;
/** The spring mammaträning's calendar links start here. */
export const SAMPLE_CALENDAR_URL = `${SITE_URL}/calendar/mammatraning-var-2027`;

/** Both days of the spring mammaträning, in Swedish. */
const SAMPLE_CALENDAR: CalendarLinks = {
  ics: `${SAMPLE_CALENDAR_URL}.ics?sessions=tue,thu&lang=sv`,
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
  payment: {
    amount: "1 650,00 kr",
    bankgiro: "000-0000",
    dueDate: "22 januari 2027",
    reference: "Q2MXHP",
    swish: "070-174 06 99",
  },
  place: "Malmö Muay Thai, Barkgatan 9, Malmö",
  reference: "Q2MXHP",
  schedule: { start: "19 januari 2027", weeks: 6 },
  siteUrl: SITE_URL,
  subjectPrefix: "",
  vatNote: "Inkl. 6% moms",
};

export const SAMPLE_NOTIFICATION: BookingNotificationEmailInput = {
  adminUrl: `${SITE_URL}/admin`,
  amount: "1 650,00 kr",
  babyAge: "4 månader",
  bookingLocale: "sv",
  confirmation: "delivered",
  courseKind: "mammatraning",
  courseTitle: "Mammaträning vår",
  days: ["Tisdagar 10:00–11:00 (Bara mammor)", "Torsdagar 10:00–11:00"],
  email: "anna.andersson@example.com",
  health: "Lite ont i ena axeln sedan förlossningen.",
  instagramHandle: "anna.tranar",
  name: "Anna Andersson",
  reference: "Q2MXHP",
  singleClass: false,
  siteUrl: SITE_URL,
  subjectPrefix: "",
  vatNote: "Inkl. 6% moms",
};

export const SAMPLE_RECEIPT: ReceiptEmailInput = {
  bookingUrl: BOOKING_URL,
  calendar: SAMPLE_CALENDAR,
  firstName: "Anna",
  locale: "sv",
  receipt: {
    heading: "Kvitto",
    note: "Det här mejlet är ditt kvitto. Spara eller skriv ut det om du vill söka friskvårdsbidrag hos din arbetsgivare. 💛",
    rows: [
      ["Kvittonummer", "2027-001"],
      ["Kvittodatum", "14 januari 2027"],
      ["Säljare", "Sofie Exempelsson (demo)\nExempelgatan 1\n211 00 Malmö"],
      ["Organisationsnummer", "000000-0000"],
      ["Momsreg.nr", "SE000000000001"],
      ["F-skatt", "Godkänd för F-skatt"],
      ["Köpare", "Anna Andersson"],
      [
        "Avser",
        "Mammaträning: Mammaträning vår\nStart 19 januari 2027, 6 veckor\nTisdagar 10:00–11:00\nTorsdagar 10:00–11:00\n12 pass (2 per vecka)",
      ],
      ["Belopp", "1 650,00 kr"],
      ["varav moms (6%)", "93,40 kr (1 556,60 kr exkl. moms)"],
      ["Betalningsdatum", "12 januari 2027"],
      ["Betalsätt", "Bankgiro"],
      ["Bokningsnummer", "Q2MXHP"],
    ],
  },
  receiptNumber: "2027-001",
  siteUrl: SITE_URL,
  subjectPrefix: "",
};

export const SAMPLE_FREE_BOOKING: FreeBookingEmailInput = {
  bookingUrl: BOOKING_URL,
  calendar: SAMPLE_CALENDAR,
  courseTitle: "Mammaträning vår",
  days: ["Tisdagar 10:00–11:00", "Torsdagar 10:00–11:00"],
  firstName: "Anna",
  locale: "sv",
  reference: "Q2MXHP",
  siteUrl: SITE_URL,
  subjectPrefix: "",
};

export const SAMPLE_PASSWORD_RESET: PasswordResetEmailInput = {
  locale: "sv",
  resetUrl: `${SITE_URL}/auth/reset-password?token=preview`,
  siteUrl: SITE_URL,
  subjectPrefix: "",
};
