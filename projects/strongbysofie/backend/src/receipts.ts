/**
 * Receipts for paid bookings. Participants pay by Swish or bankgiro; when
 * the money has arrived she marks the booking paid (`bookings.markPaid`),
 * and that issues the receipt: the next number of the year's series and a
 * fixed copy of who sold what to whom and how it was paid, saved on the
 * booking (`bookings.receipt`). The receipt email prints that copy, so later
 * edits to the course or to the seller details never change a receipt that
 * was issued. It works for friskvårdsbidrag, and the email says so.
 *
 * Pure: `convex/bookings.ts` counts the series and stores the receipt, and
 * `convex/bookingEmail.ts` lays `receiptView` out as HTML and plain text.
 * `convex/receipts.ts` hands the same views to `/admin`, which makes PDFs.
 */
import type { PaymentMethod } from "./bookings";
import { firstSessionDate, weekdayPlural } from "./courses";
import type { CourseKind, Localized, PublicCourse, Weekday } from "./courses";
import type { SupportedLocale } from "./i18n";
import { vatNumber } from "./seller";
import type { SellerVat, StoredSeller } from "./seller";
import { stockholmDate } from "./timeZone";

/** One booked session day, as the course had it when the receipt was issued. */
export type ReceiptSession = {
  readonly endTime: string;
  readonly startTime: string;
  readonly weekday: Weekday;
};

/** The VAT in the amount, or that none was charged. */
export type ReceiptVat =
  | { readonly registered: false }
  | {
      /** The amount without VAT. */
      readonly netSek: number;
      readonly ratePercent: number;
      readonly registered: true;
      /** The VAT included in the amount, to the öre. */
      readonly vatSek: number;
    };

/** The seller as a receipt prints her, apart from the organisation number. */
type ReceiptSellerDetails = {
  readonly addressLines: Array<string>;
  readonly approvedForFSkatt: boolean;
  readonly name: string;
};

/** Everything a receipt holds apart from its seller. Never edited once issued. */
type ReceiptBody = {
  /** What was paid, VAT included, in kronor. */
  readonly amountSek: number;
  readonly bookingReference: string;
  readonly buyerName: string;
  /**
   * The number of the receipt this one credits; `null` on a sale. Nothing
   * issues credit receipts yet: a refund would get `kind: "credit"`, the next
   * number of the same series, and the original's number here.
   */
  readonly creditsNumber: string | null;
  /** When the number was assigned (ms). */
  readonly issuedAt: number;
  readonly item: {
    readonly courseKind: CourseKind;
    readonly courseTitle: Localized;
    /** `sessionsPerWeek` × `weeks`. */
    readonly sessionCount: number;
    /** The session days booked, in the order chosen. */
    readonly sessions: Array<ReceiptSession>;
    readonly sessionsPerWeek: number;
    /** `YYYY-MM-DD`. */
    readonly startDate: string;
    readonly weeks: number;
  };
  readonly kind: "sale";
  /**
   * `<year>-<sequence>`, e.g. `2027-001`. Receipts issued before the series
   * took over Sofie's own numbering keep their `SBS-2027-0001`.
   */
  readonly number: string;
  readonly payment: {
    readonly method: PaymentMethod;
    /** `YYYY-MM-DD`: the day the money arrived, as Sofie entered it. */
    readonly paidOn: string;
  };
  readonly vat: ReceiptVat;
};

/** A receipt ready to print, with the seller's organisation number readable. */
export type Receipt = ReceiptBody & {
  readonly seller: ReceiptSellerDetails & { readonly organisationNumber: string };
};

/**
 * What `bookings.receipt` stores (`receiptValidator`): the receipt with the
 * seller's organisation number sealed (`personalDataCrypto.ts`), because a
 * sole trader's is her personnummer.
 */
export type StoredReceipt = ReceiptBody & {
  readonly seller: ReceiptSellerDetails & { readonly organisationNumberEncrypted: string };
};

/** A stored receipt and its seller's organisation number, opened. */
export type OpenedReceiptInput = {
  readonly organisationNumber: string;
  readonly receipt: StoredReceipt;
};

/** The printable receipt for a stored one whose organisation number was opened. */
export function openedReceipt(input: OpenedReceiptInput): Receipt {
  const seller = input.receipt.seller;
  return {
    ...input.receipt,
    seller: {
      addressLines: seller.addressLines,
      approvedForFSkatt: seller.approvedForFSkatt,
      name: seller.name,
      organisationNumber: input.organisationNumber,
    },
  };
}

/**
 * `2027-001`: the year's series and the place in it, at least three digits,
 * the way Sofie numbers the receipts she writes by hand, so the site's carry
 * on from hers.
 */
export function formatReceiptNumber(opts: { sequence: number; year: number }) {
  return `${opts.year}-${String(opts.sequence).padStart(3, "0")}`;
}

/** What a receipt number is sorted by. */
type ReceiptNumberParts = {
  readonly place: number;
  /** 0 for the old `SBS-` series, 1 for today's. */
  readonly series: number;
  readonly year: number;
};

function receiptNumberParts(number: string): ReceiptNumberParts {
  const match = /^(SBS-)?(\d+)-(\d+)$/.exec(number);
  if (!match) {
    throw new Error(`Unexpected receipt number: ${number}`);
  }
  return { place: Number(match[3]), series: match[1] ? 0 : 1, year: Number(match[2]) };
}

/**
 * Orders receipt numbers as the series go, not as text: `2027-999` comes
 * before `2027-1000`, and a year's `SBS-2027-0001`s (a series of their own)
 * before its `2027-001`s.
 */
export function compareReceiptNumbers(a: string, b: string) {
  const left = receiptNumberParts(a);
  const right = receiptNumberParts(b);
  return left.year - right.year || left.series - right.series || left.place - right.place;
}

/** The highest place in a year's series an admin may type: a typo's guard. */
export const MAX_RECEIPT_SEQUENCE = 99_999;

/** The year whose series a payment's receipt belongs to: the year of `paidOn` (`YYYY-MM-DD`). */
export function receiptYear(paidOn: string) {
  return Number(paidOn.slice(0, 4));
}

/** Whole öre in `amountSek`, which never has finer than öre. */
function toOre(amountSek: number) {
  return Math.round(amountSek * 100);
}

/**
 * `ratePercent` as an exact fraction `numerator / denominator`, read from its
 * decimal digits (`2.4` is 24/10), so no binary float error reaches the VAT.
 */
function exactRate(ratePercent: number) {
  const match = /^(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(String(ratePercent));
  if (!match) {
    throw new Error(`Unexpected VAT rate: ${ratePercent}`);
  }
  const [, whole = "", fraction = "", exponent = "0"] = match;
  const decimals = fraction.length - Number(exponent);
  const digits = BigInt(`${whole}${fraction}`);
  return decimals >= 0
    ? { denominator: 10n ** BigInt(decimals), numerator: digits }
    : { denominator: 1n, numerator: digits * 10n ** BigInt(-decimals) };
}

/**
 * The VAT in `amountSek`. Prices include VAT, so it is
 * `amount × rate / (100 + rate)`, rounded half up to the öre: 93,40 kr of
 * 1 650 kr at 6%. Worked in whole öre with exact integers, so a half öre
 * always rounds up and the VAT and the net always add up to the amount.
 */
export function receiptVat(opts: { amountSek: number; vat: SellerVat }): ReceiptVat {
  if (!opts.vat.registered) {
    return { registered: false };
  }
  const ratePercent = opts.vat.ratePercent;
  const rate = exactRate(ratePercent);
  const amountOre = BigInt(toOre(opts.amountSek));
  const numerator = amountOre * rate.numerator;
  const denominator = 100n * rate.denominator + rate.numerator;
  const vatOre = (2n * numerator + denominator) / (2n * denominator);
  return {
    netSek: Number(amountOre - vatOre) / 100,
    ratePercent,
    registered: true,
    vatSek: Number(vatOre) / 100,
  };
}

/** Everything a sale's receipt is made from, read when the booking is marked paid. */
export type ReceiptInput = {
  readonly amountSek: number;
  readonly bookingReference: string;
  readonly buyerName: string;
  readonly course: Pick<PublicCourse, "kind" | "startDate" | "title" | "weeks"> & {
    readonly sessions: ReadonlyArray<ReceiptSession & { readonly id: string }>;
  };
  readonly issuedAt: number;
  readonly number: string;
  readonly payment: { readonly method: PaymentMethod; readonly paidOn: string };
  /** As the `settings` row has it; the sealed organisation number is copied as it is. */
  readonly seller: StoredSeller;
  /** The booked session days, as ids of `course.sessions`. */
  readonly sessionIds: ReadonlyArray<string>;
  /** How many session days a week the amount is the course's price for. */
  readonly sessionsPerWeek: number;
};

/** The receipt for a booking that is being marked paid: a copy of everything it prints. */
export function buildReceipt(input: ReceiptInput): StoredReceipt {
  const course = input.course;
  return {
    amountSek: input.amountSek,
    bookingReference: input.bookingReference,
    buyerName: input.buyerName,
    creditsNumber: null,
    issuedAt: input.issuedAt,
    item: {
      courseKind: course.kind,
      courseTitle: { en: course.title.en, sv: course.title.sv },
      sessionCount: input.sessionsPerWeek * course.weeks,
      sessions: input.sessionIds.flatMap((id) => {
        const session = course.sessions.find((candidate) => candidate.id === id);
        return session
          ? [{ endTime: session.endTime, startTime: session.startTime, weekday: session.weekday }]
          : [];
      }),
      sessionsPerWeek: input.sessionsPerWeek,
      startDate: course.startDate,
      weeks: course.weeks,
    },
    kind: "sale",
    number: input.number,
    payment: { method: input.payment.method, paidOn: input.payment.paidOn },
    seller: {
      addressLines: [...input.seller.addressLines],
      approvedForFSkatt: input.seller.approvedForFSkatt,
      name: input.seller.name,
      organisationNumberEncrypted: input.seller.organisationNumberEncrypted,
    },
    vat: receiptVat({ amountSek: input.amountSek, vat: input.seller.vat }),
  };
}

/** `1 650,00 kr` in Swedish, `SEK 1,650.00` in English. */
export function formatSek(locale: SupportedLocale, amountSek: number) {
  const ore = toOre(amountSek);
  const whole = String(Math.trunc(ore / 100));
  const fraction = String(ore % 100).padStart(2, "0");
  const grouped = whole.replaceAll(/\B(?=(?:\d{3})+$)/g, locale === "sv" ? " " : ",");
  return locale === "sv" ? `${grouped},${fraction} kr` : `SEK ${grouped}.${fraction}`;
}

/**
 * A price as the site shows it: whole kronor without decimals ("1 650 kr" /
 * "SEK 1,650"), with them only when there are öre. Receipts keep
 * {@link formatSek}'s fixed two decimals.
 */
export function formatPrice(locale: SupportedLocale, amountSek: number) {
  if (!Number.isInteger(amountSek)) {
    return formatSek(locale, amountSek);
  }
  const grouped = String(amountSek).replaceAll(/\B(?=(?:\d{3})+$)/g, locale === "sv" ? " " : ",");
  return locale === "sv" ? `${grouped} kr` : `SEK ${grouped}`;
}

const LOCALE_TAGS = { en: "en-GB", sv: "sv-SE" } as const satisfies Record<SupportedLocale, string>;

/** `19 januari 2027` / `19 January 2027`, from `YYYY-MM-DD`. */
export function formatDay(locale: SupportedLocale, isoDate: string) {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** `Tisdag 29 december 2026` / `Tuesday 29 December 2026`, from `YYYY-MM-DD`. */
function formatWeekdayAndDay(locale: SupportedLocale, isoDate: string) {
  const day = new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    weekday: "long",
    year: "numeric",
  }).format(new Date(`${isoDate}T00:00:00Z`));
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}`;
}

/** A course's schedule, and which of its session days to name. */
export type SessionLinesInput = {
  readonly sessions: ReadonlyArray<ReceiptSession>;
  readonly startDate: string;
  readonly weeks: number;
};

/**
 * One line per session day. A course that runs for weeks names the weekday
 * (`Tisdagar 10:00–11:00`); a single class (`weeks: 1`) names its date
 * (`Tisdag 29 december 2026 10:00–11:00`).
 */
export function sessionLines(locale: SupportedLocale, input: SessionLinesInput) {
  return input.sessions.map((session) => {
    const day =
      input.weeks === 1
        ? formatWeekdayAndDay(
            locale,
            firstSessionDate({ startDate: input.startDate, weekday: session.weekday }),
          )
        : weekdayPlural(locale, session.weekday);
    return `${day} ${session.startTime}–${session.endTime}`;
  });
}

type ReceiptCopy = {
  readonly courseKinds: Record<CourseKind, string>;
  readonly fSkatt: string;
  readonly heading: string;
  readonly labels: Record<
    | "amount"
    | "bookingReference"
    | "buyer"
    | "fSkatt"
    | "issued"
    | "item"
    | "method"
    | "number"
    | "organisationNumber"
    | "paidOn"
    | "seller"
    | "vat"
    | "vatNumber",
    string
  >;
  readonly methods: Record<PaymentMethod, string>;
  readonly netOfVat: (net: string) => string;
  readonly note: string;
  readonly noVat: string;
  readonly sessionCount: (opts: { count: number; perWeek: number }) => string;
  readonly start: (opts: { day: string; weeks: number }) => string;
  readonly vatIncluded: (ratePercent: number) => string;
};

const RECEIPT_COPY = {
  en: {
    courseKinds: { mammatraning: "Postnatal training", tjejtraning: "Women's training" },
    fSkatt: "Approved for F-tax (godkänd för F-skatt)",
    heading: "Receipt",
    labels: {
      amount: "Amount",
      bookingReference: "Booking reference",
      buyer: "Buyer",
      fSkatt: "F-tax",
      issued: "Receipt date",
      item: "For",
      method: "Payment method",
      number: "Receipt number",
      organisationNumber: "Organisation number",
      paidOn: "Payment date",
      seller: "Seller",
      vat: "VAT",
      vatNumber: "VAT number",
    },
    methods: { bankgiro: "Bankgiro", other: "Other", swish: "Swish" },
    netOfVat: (net: string) => `${net} excl. VAT`,
    note: "This email is your receipt. Save or print it if you'd like to claim a wellness allowance (friskvårdsbidrag) from your employer. 💛",
    noVat: "No VAT charged",
    sessionCount: (opts: { count: number; perWeek: number }) =>
      `${opts.count} sessions (${opts.perWeek} per week)`,
    start: (opts: { day: string; weeks: number }) => `Starts ${opts.day}, ${opts.weeks} weeks`,
    vatIncluded: (ratePercent: number) => `of which VAT (${ratePercent}%)`,
  },
  sv: {
    courseKinds: { mammatraning: "Mammaträning", tjejtraning: "Tjejträning" },
    fSkatt: "Godkänd för F-skatt",
    heading: "Kvitto",
    labels: {
      amount: "Belopp",
      bookingReference: "Bokningsnummer",
      buyer: "Köpare",
      fSkatt: "F-skatt",
      issued: "Kvittodatum",
      item: "Avser",
      method: "Betalsätt",
      number: "Kvittonummer",
      organisationNumber: "Organisationsnummer",
      paidOn: "Betalningsdatum",
      seller: "Säljare",
      vat: "Moms",
      vatNumber: "Momsreg.nr",
    },
    methods: { bankgiro: "Bankgiro", other: "Annat", swish: "Swish" },
    netOfVat: (net: string) => `${net} exkl. moms`,
    note: "Det här mejlet är ditt kvitto. Spara eller skriv ut det om du vill söka friskvårdsbidrag hos din arbetsgivare. 💛",
    noVat: "Ingen moms debiteras",
    sessionCount: (opts: { count: number; perWeek: number }) =>
      `${opts.count} pass (${opts.perWeek} per vecka)`,
    start: (opts: { day: string; weeks: number }) => `Start ${opts.day}, ${opts.weeks} veckor`,
    vatIncluded: (ratePercent: number) => `varav moms (${String(ratePercent).replace(".", ",")}%)`,
  },
} as const satisfies Record<SupportedLocale, ReceiptCopy>;

/** A receipt ready to lay out: its heading, label/value rows, and a line for under it. */
export type ReceiptView = {
  readonly heading: string;
  /** In Sofie's voice: this email is the receipt, e.g. for friskvårdsbidrag. */
  readonly note: string;
  /** A value may span lines (`\n`). */
  readonly rows: ReadonlyArray<readonly [label: string, value: string]>;
};

/**
 * What was bought, a line at a time. A course that runs for weeks says when
 * it starts, for how long and on which weekdays; a single class
 * (`weeks: 1`) says its date instead, so nothing reads "1 veckor".
 */
function itemLines(receipt: Receipt, locale: SupportedLocale) {
  const copy = RECEIPT_COPY[locale];
  const item = receipt.item;
  const title = `${copy.courseKinds[item.courseKind]}: ${item.courseTitle[locale]}`;
  const days = sessionLines(locale, item);
  if (item.weeks === 1) {
    return [title, ...days];
  }
  return [
    title,
    copy.start({ day: formatDay(locale, item.startDate), weeks: item.weeks }),
    ...days,
    copy.sessionCount({ count: item.sessionCount, perWeek: item.sessionsPerWeek }),
  ];
}

/**
 * `receipt` in `locale`, in the order a receipt reads: its number and dates,
 * who sold (with her VAT number when she charged VAT), who bought, what,
 * for how much, and how it was paid.
 */
export function receiptView(receipt: Receipt, locale: SupportedLocale): ReceiptView {
  const copy = RECEIPT_COPY[locale];
  const labels = copy.labels;
  const vat = receipt.vat;
  const vatRow = vat.registered
    ? ([
        copy.vatIncluded(vat.ratePercent),
        `${formatSek(locale, vat.vatSek)} (${copy.netOfVat(formatSek(locale, vat.netSek))})`,
      ] as const)
    : ([labels.vat, copy.noVat] as const);
  return {
    heading: copy.heading,
    note: copy.note,
    rows: [
      [labels.number, receipt.number],
      [labels.issued, formatDay(locale, stockholmDate(receipt.issuedAt))],
      [labels.seller, [receipt.seller.name, ...receipt.seller.addressLines].join("\n")],
      [labels.organisationNumber, receipt.seller.organisationNumber],
      // Whether she was registered is the receipt's own copy, made when it was issued.
      ...(vat.registered
        ? [[labels.vatNumber, vatNumber(receipt.seller.organisationNumber)] as const]
        : []),
      ...(receipt.seller.approvedForFSkatt ? [[labels.fSkatt, copy.fSkatt] as const] : []),
      [labels.buyer, receipt.buyerName],
      [labels.item, itemLines(receipt, locale).join("\n")],
      [labels.amount, formatSek(locale, receipt.amountSek)],
      vatRow,
      [labels.paidOn, formatDay(locale, receipt.payment.paidOn)],
      [labels.method, copy.methods[receipt.payment.method]],
      [labels.bookingReference, receipt.bookingReference],
    ],
  };
}
