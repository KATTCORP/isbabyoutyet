/**
 * Every word the emails say, in Sofie's voice: warm, "du", a few emoji.
 * Swedish and English, except the admins' notification, which is always
 * Swedish. Facts (dates, amounts, receipt rows) come formatted from the
 * backend; this is the copy around them.
 */
import type { EmailLocale } from "./content";

/** Sofie's public contact details, as the site shows them (`web/src/lib/site.ts`). */
export const CONTACT_EMAIL = "hej@strongbysofie.se";
export const INSTAGRAM_HANDLE = "sofieostrom";
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

type BrandCopy = {
  readonly logoAlt: string;
  readonly previewBanner: string;
  readonly tagline: string;
};

export const BRAND_COPY = {
  en: {
    logoAlt: "Strong by Sofie",
    previewBanner: "Preview: this message is not from the real site.",
    tagline: "Postnatal and women's training, muay thai style, in Malmö 💛",
  },
  sv: {
    logoAlt: "Strong by Sofie",
    previewBanner: "Förhandsversion: det här mejlet kommer inte från den riktiga sajten.",
    tagline: "Mammaträning och tjejträning med muay thai i Malmö 💛",
  },
} as const satisfies Record<EmailLocale, BrandCopy>;

/** How a payment is put in words, by which numbers there are to pay to. */
export type PaymentWords = {
  readonly amount: string;
  readonly bankgiro: string | null;
  readonly dueDate: string;
  readonly reference: string;
  readonly swish: string | null;
};

type ConfirmationCopy = {
  readonly bookingButton: string;
  readonly bookingIntro: string;
  readonly bring: Record<"mammatraning" | "tjejtraning", string>;
  readonly greeting: (name: string) => string;
  readonly groupChatWithHandle: (handle: string) => string;
  readonly heading: string;
  readonly intro: string;
  readonly invoice: string;
  readonly labels: Record<
    "amount" | "course" | "day" | "days" | "place" | "reference" | "start" | "weeks",
    string
  >;
  readonly payment: {
    readonly intro: (words: PaymentWords) => string;
    readonly labels: Record<"amount" | "bankgiro" | "dueDate" | "reference" | "swish", string>;
    readonly outro: string;
    readonly title: string;
  };
  readonly previewText: (title: string) => string;
  readonly signOff: string;
  readonly subject: (title: string) => string;
  readonly weeks: (weeks: number) => string;
};

/** "bankgiro 123-4567 eller Swish 123 456 78 90", or just the one there is. */
function payTo(words: PaymentWords, or: string) {
  const ways = [
    ...(words.bankgiro === null ? [] : [`bankgiro ${words.bankgiro}`]),
    ...(words.swish === null ? [] : [`Swish ${words.swish}`]),
  ];
  return ways.join(` ${or} `);
}

export const CONFIRMATION_COPY = {
  en: {
    bookingButton: "See your booking",
    bookingIntro: "See your booking, and where it stands, any time:",
    bring: {
      mammatraning:
        "Bring comfy workout clothes, a water bottle and a blanket or bouncer for your little one. You can always borrow gear. Babies are always welcome, and we pause for feeds, nappy changes and cuddles whenever needed. No experience needed: we start from the basics. 🥊",
      tjejtraning:
        "This is proper muay thai at a higher pace, so expect to get sweaty! Bring workout clothes, a water bottle and a towel. Borrowing gloves is fine for your first class or two; after that you'll need your own to keep going. To spar, you'll also need your own shin guards and a mouthguard. 🔥\n\nThis class is your own time, so you come to it without your baby. 💛",
    },
    greeting: (name: string) => `Hi ${name}!`,
    groupChatWithHandle: (handle: string) =>
      `I'll add you (@${handle}) to the Instagram group chat before we start.`,
    heading: "You're booked! 🥊",
    intro: "I'm so happy you're joining me! Your place is booked. 💛",
    invoice:
      "The invoice comes from me in a separate email. Once it's paid I'll send you a receipt, which also works for a wellness allowance (friskvårdsbidrag).",
    labels: {
      amount: "Price",
      course: "Course",
      day: "Day",
      days: "Days",
      place: "Place",
      reference: "Booking reference",
      start: "Starts",
      weeks: "Length",
    },
    payment: {
      intro: (words: PaymentWords) =>
        `Pay ${words.amount} to ${payTo(words, "or")} by ${words.dueDate}, and mark the payment with ${words.reference} so I know it's yours. The date is the latest; the sooner, the surer your spot.`,
      labels: {
        amount: "Amount",
        bankgiro: "Bankgiro",
        dueDate: "At the latest",
        reference: "Mark it with",
        swish: "Swish",
      },
      outro:
        "Once it's in I'll send you a receipt, which also works for a wellness allowance (friskvårdsbidrag).",
      // Prominent: paying is what secures the spot; the date is only the latest.
      title: "Pay as soon as you can to secure your spot 💕",
    },
    previewText: (title: string) => `Your place on ${title} is booked. Here's everything you need.`,
    signOff: "See you on the mat! 🥊\nHugs, Sofie",
    subject: (title: string) => `You're booked: ${title} 🥊`,
    weeks: (weeks: number) => `${weeks} weeks`,
  },
  sv: {
    bookingButton: "Se din bokning",
    bookingIntro: "Se din bokning, och hur det går med den, när du vill:",
    bring: {
      mammatraning:
        "Ta med bekväma träningskläder, en vattenflaska och gärna en filt eller babysitter till din lilla. Utrustning finns alltid att låna. Bebisar är alltid välkomna, och vi pausar för amning, blöjbyten och gos när det behövs. Inga förkunskaper krävs: vi börjar från grunden. 🥊",
      tjejtraning:
        "Det här är vanlig thaiboxning i högre tempo, så räkna med att bli svettig! Ta med träningskläder, en vattenflaska och en handduk. Handskar går bra att låna första passet eller två, sen behöver du egna för att fortsätta. Vill du sparras behöver du också egna benskydd och tandskydd. 🔥\n\nTjejpasset är din egen stund, så dit kommer du utan bebis. 💛",
    },
    greeting: (name: string) => `Hej ${name}!`,
    groupChatWithHandle: (handle: string) =>
      `Jag lägger till dig (@${handle}) i gruppchatten på Instagram innan vi börjar.`,
    heading: "Du är bokad! 🥊",
    intro: "Vad roligt att du vill träna med mig! Din plats är bokad. 💛",
    invoice:
      "Fakturan kommer från mig i ett separat mejl. När den är betald skickar jag ett kvitto, som också funkar för friskvårdsbidrag.",
    labels: {
      amount: "Pris",
      course: "Kurs",
      day: "Dag",
      days: "Dagar",
      place: "Plats",
      reference: "Bokningsnummer",
      start: "Start",
      weeks: "Längd",
    },
    payment: {
      intro: (words: PaymentWords) =>
        `Betala ${words.amount} till ${payTo(words, "eller")} senast ${words.dueDate}, och märk betalningen med ${words.reference} så att jag vet att den är din. Datumet är det senaste – ju förr, desto säkrare är din plats.`,
      labels: {
        amount: "Belopp",
        bankgiro: "Bankgiro",
        dueDate: "Senast",
        reference: "Märk med",
        swish: "Swish",
      },
      outro:
        "När pengarna har kommit in skickar jag ett kvitto, som också funkar för friskvårdsbidrag.",
      // Prominent: paying is what secures the spot; the date is only the latest.
      title: "Betala så snart du kan för att säkra din plats 💕",
    },
    previewText: (title: string) => `Din plats på ${title} är bokad. Här är allt du behöver veta.`,
    signOff: "Vi ses på mattan! 🥊\nKram, Sofie",
    subject: (title: string) => `Du är bokad: ${title} 🥊`,
    weeks: (weeks: number) => `${weeks} veckor`,
  },
} as const satisfies Record<EmailLocale, ConfirmationCopy>;

type CalendarCopy = {
  readonly intro: string;
  readonly link: string;
};

/** The calendar links in the participant's emails (the site says the same in `calendar_*`). */
export const CALENDAR_COPY = {
  en: {
    intro: "Put your classes in your calendar 📅",
    link: "Open in your calendar",
  },
  sv: {
    intro: "Lägg in dina pass i kalendern 📅",
    link: "Öppna i kalendern",
  },
} as const satisfies Record<EmailLocale, CalendarCopy>;

type ClassCancelledCopy = {
  readonly bookingButton: string;
  readonly bookingIntro: string;
  /** For someone who put the class in a calendar: it won't go away by itself. */
  readonly calendar: string;
  readonly greeting: (name: string) => string;
  readonly heading: string;
  readonly intro: (day: string) => string;
  readonly labels: Record<"class" | "course" | "place" | "reason", string>;
  /** Only when the booking has other classes, which go ahead. */
  readonly otherClasses: string;
  readonly payment: string;
  readonly previewText: (day: string) => string;
  readonly signOff: string;
  readonly subject: (opts: { day: string; title: string }) => string;
};

/** A cancelled class, to everyone booked on it. Payment is Sofie's to sort out person by person. */
export const CLASS_CANCELLED_COPY = {
  en: {
    bookingButton: CONFIRMATION_COPY.en.bookingButton,
    bookingIntro: CONFIRMATION_COPY.en.bookingIntro,
    calendar:
      "If you put the class in your calendar, please take it out, so you don't come along for nothing.",
    greeting: (name: string) => `Hi ${name}!`,
    heading: "Class cancelled",
    intro: (day: string) => `I'm so sorry, but I have to cancel the class on ${day}. 💔`,
    labels: { class: "Class", course: "Course", place: "Place", reason: "Why" },
    otherClasses: "Your other classes go ahead as usual.",
    payment: `Questions about your payment? Get in touch at ${CONTACT_EMAIL} and we'll sort it out together. 💛`,
    previewText: (day: string) => `The class on ${day} is cancelled.`,
    signOff: "Hugs, Sofie",
    subject: (opts: { day: string; title: string }) => `Cancelled: ${opts.title}, ${opts.day}`,
  },
  sv: {
    bookingButton: CONFIRMATION_COPY.sv.bookingButton,
    bookingIntro: CONFIRMATION_COPY.sv.bookingIntro,
    calendar:
      "Har du lagt in passet i din kalender? Ta bort det därifrån, så att du inte går dit i onödan.",
    greeting: (name: string) => `Hej ${name}!`,
    heading: "Passet är inställt",
    intro: (day: string) => `Tyvärr måste jag ställa in passet ${day}. 💔`,
    labels: { class: "Pass", course: "Kurs", place: "Plats", reason: "Varför" },
    otherClasses: "Dina andra pass blir av som vanligt.",
    payment: `Har du frågor om betalningen? Hör av dig till mig på ${CONTACT_EMAIL} så löser vi det tillsammans. 💛`,
    previewText: (day: string) => `Passet ${day} är inställt.`,
    signOff: "Kram, Sofie",
    subject: (opts: { day: string; title: string }) => `Inställt: ${opts.title}, ${opts.day}`,
  },
} as const satisfies Record<EmailLocale, ClassCancelledCopy>;

type NotificationCopy = {
  readonly adminButton: string;
  readonly adminIntro: string;
  readonly confirmation: Record<
    "delivered" | "pending" | "sent" | "undelivered",
    (email: string) => string
  >;
  readonly heading: string;
  readonly intro: (title: string) => string;
  readonly labels: Record<
    | "amount"
    | "babyAge"
    | "course"
    | "day"
    | "days"
    | "email"
    | "health"
    | "instagram"
    | "language"
    | "name"
    | "reference",
    string
  >;
  readonly languages: Record<EmailLocale, string>;
  readonly previewText: (name: string) => string;
  readonly subject: (opts: { name: string; title: string }) => string;
};

/** The admins' notification: always Swedish. */
export const NOTIFICATION_COPY = {
  adminButton: "Öppna admin",
  adminIntro: "Personnummer och adress till fakturan hittar du i admin:",
  confirmation: {
    delivered: (email: string) => `Bekräftelsen är levererad till ${email}.`,
    pending: (email: string) => `Bekräftelsen till ${email} skickas fortfarande.`,
    sent: (email: string) => `Bekräftelsen är skickad till ${email} (ingen leveransrapport än).`,
    undelivered: (email: string) =>
      `Bekräftelsen kom inte fram till ${email}. Hör av dig till hen på annat sätt, så att fakturan också når fram.`,
  },
  heading: "Ny bokning! 🎉",
  intro: (title: string) => `Ny bokning till ${title}! 🎉`,
  labels: {
    amount: "Belopp",
    babyAge: "Bebisens ålder",
    course: "Kurs",
    day: "Dag",
    days: "Dagar",
    email: "E-post",
    health: "Hälsa och skador",
    instagram: "Instagram",
    language: "Språk",
    name: "Namn",
    reference: "Bokningsnummer",
  },
  languages: { en: "Engelska", sv: "Svenska" },
  previewText: (name: string) => `${name} har bokat en plats.`,
  subject: (opts: { name: string; title: string }) => `Ny bokning: ${opts.name}, ${opts.title}`,
} as const satisfies NotificationCopy;

type ReceiptEmailCopy = {
  readonly bookingButton: string;
  readonly bookingIntro: string;
  readonly greeting: (name: string) => string;
  readonly heading: string;
  readonly intro: string;
  readonly previewText: string;
  readonly signOff: string;
  readonly subject: (number: string) => string;
};

export const RECEIPT_EMAIL_COPY = {
  en: {
    bookingButton: CONFIRMATION_COPY.en.bookingButton,
    bookingIntro: CONFIRMATION_COPY.en.bookingIntro,
    greeting: (name: string) => `Hi ${name}!`,
    heading: "Thank you! 💛",
    intro: "Thank you, your payment has arrived! Here is your receipt. 💛",
    previewText: "Your payment has arrived. Here is your receipt.",
    signOff: CONFIRMATION_COPY.en.signOff,
    subject: (number: string) => `Your receipt ${number}`,
  },
  sv: {
    bookingButton: CONFIRMATION_COPY.sv.bookingButton,
    bookingIntro: CONFIRMATION_COPY.sv.bookingIntro,
    greeting: (name: string) => `Hej ${name}!`,
    heading: "Tack! 💛",
    intro: "Tack, din betalning har kommit in! Här är ditt kvitto. 💛",
    previewText: "Din betalning har kommit in. Här är ditt kvitto.",
    signOff: CONFIRMATION_COPY.sv.signOff,
    subject: (number: string) => `Ditt kvitto ${number}`,
  },
} as const satisfies Record<EmailLocale, ReceiptEmailCopy>;

type PasswordResetCopy = {
  readonly button: string;
  readonly buttonIntro: string;
  readonly expiry: string;
  readonly greeting: string;
  readonly heading: string;
  readonly ignore: string;
  readonly intro: string;
  readonly subject: string;
};

export const PASSWORD_RESET_COPY = {
  en: {
    button: "Choose a new password",
    buttonIntro: "Choose a new one here:",
    expiry: "The link works once and expires in 30 minutes.",
    greeting: "Hi!",
    heading: "A new password 🔑",
    ignore: "If you didn't ask for this, you can ignore this email. 💛",
    intro: "Someone asked to reset the password for your Strong by Sofie account.",
    subject: "Reset your Strong by Sofie password",
  },
  sv: {
    button: "Välj ett nytt lösenord",
    buttonIntro: "Välj ett nytt här:",
    expiry: "Länken fungerar en gång och slutar gälla om 30 minuter.",
    greeting: "Hej!",
    heading: "Nytt lösenord 🔑",
    ignore: "Om det inte var du som bad om det kan du strunta i det här mejlet. 💛",
    intro: "Någon har bett om att få återställa lösenordet till ditt konto på Strong by Sofie.",
    subject: "Återställ ditt lösenord till Strong by Sofie",
  },
} as const satisfies Record<EmailLocale, PasswordResetCopy>;
