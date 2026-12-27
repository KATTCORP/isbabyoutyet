import { expect, test } from "vitest";
import { PLACEHOLDER_COURSES } from "./courses";
import {
  buildReceipt,
  compareReceiptNumbers,
  formatReceiptNumber,
  formatPrice,
  formatSek,
  openedReceipt,
  receiptVat,
  receiptView,
  receiptYear,
  sessionLines,
} from "./receipts";
import type { ReceiptInput } from "./receipts";
import { vatNumber } from "./seller";
import type { StoredSeller } from "./seller";

const SOFIE: StoredSeller = {
  addressLines: ["Exempelgatan 1", "211 00 Malmö"],
  approvedForFSkatt: true,
  name: "Sofie Exempelsson",
  organisationNumberEncrypted: "v1.sealed.text",
  vat: { ratePercent: 6, registered: true },
};

function mamma() {
  const course = PLACEHOLDER_COURSES[0];
  if (!course) {
    throw new Error("expected a placeholder course");
  }
  return course;
}

function input(overrides: Partial<ReceiptInput>): ReceiptInput {
  return {
    amountSek: 1650,
    bookingReference: "Q2MXHP",
    buyerName: "Anna Andersson",
    course: mamma(),
    issuedAt: Date.UTC(2027, 0, 14, 9, 32, 30),
    number: "2027-001",
    payment: { method: "bankgiro", paidOn: "2027-01-12" },
    seller: SOFIE,
    sessionIds: ["tue", "thu"],
    sessionsPerWeek: 2,
    ...overrides,
  };
}

/** The receipt as it prints, its seller's number opened as `900101-9802`. */
function printed(overrides: Partial<ReceiptInput>) {
  return openedReceipt({
    organisationNumber: "900101-9802",
    receipt: buildReceipt(input(overrides)),
  });
}

test("receipt numbers are the year and a sequence of at least three digits, like Sofie's own", () => {
  expect(formatReceiptNumber({ sequence: 1, year: 2027 })).toBe("2027-001");
  expect(formatReceiptNumber({ sequence: 74, year: 2026 })).toBe("2026-074");
  expect(formatReceiptNumber({ sequence: 999, year: 2027 })).toBe("2027-999");
  expect(formatReceiptNumber({ sequence: 1000, year: 2028 })).toBe("2028-1000");
});

test("receipt numbers sort by year and place, not as text, with the old series first", () => {
  expect(
    ["2028-001", "2027-1000", "SBS-2027-0002", "2027-999", "2027-074", "SBS-2027-0001"].toSorted(
      compareReceiptNumbers,
    ),
  ).toEqual(["SBS-2027-0001", "SBS-2027-0002", "2027-074", "2027-999", "2027-1000", "2028-001"]);
});

test("a receipt belongs to the year the money arrived", () => {
  expect(receiptYear("2026-12-31")).toBe(2026);
  expect(receiptYear("2027-01-01")).toBe(2027);
});

test("VAT is taken out of the price, to the öre", () => {
  expect(receiptVat({ amountSek: 1650, vat: { ratePercent: 6, registered: true } })).toEqual({
    netSek: 1556.6,
    ratePercent: 6,
    registered: true,
    vatSek: 93.4,
  });
  expect(receiptVat({ amountSek: 960, vat: { ratePercent: 6, registered: true } })).toEqual({
    netSek: 905.66,
    ratePercent: 6,
    registered: true,
    vatSek: 54.34,
  });
  expect(receiptVat({ amountSek: 1299, vat: { ratePercent: 25, registered: true } })).toEqual({
    netSek: 1039.2,
    ratePercent: 25,
    registered: true,
    vatSek: 259.8,
  });
  expect(receiptVat({ amountSek: 1650, vat: { registered: false } })).toEqual({
    registered: false,
  });
});

test("a VAT of exactly half an öre rounds up", () => {
  // 1 600 öre × 2,4 / 102,4 is 37,5 öre; floating point made it 37.
  expect(receiptVat({ amountSek: 16, vat: { ratePercent: 2.4, registered: true } })).toEqual({
    netSek: 15.62,
    ratePercent: 2.4,
    registered: true,
    vatSek: 0.38,
  });
});

test("VAT is the nearest öre, half up, and VAT plus net is the amount", () => {
  const rates = [6, 12, 25, 0.5, 2.4, 7.5, 12.25, 33.33, 99.99];
  for (const ratePercent of rates) {
    const [whole = "", fraction = ""] = String(ratePercent).split(".");
    const rateNumerator = BigInt(`${whole}${fraction}`);
    const denominator = 100n * 10n ** BigInt(fraction.length) + rateNumerator;
    for (let amountSek = 0; amountSek <= 20_000; amountSek += 7) {
      const vat = receiptVat({ amountSek, vat: { ratePercent, registered: true } });
      if (!vat.registered) {
        throw new Error("expected VAT");
      }
      const vatOre = Math.round(vat.vatSek * 100);
      const netOre = Math.round(vat.netSek * 100);
      expect(vatOre / 100).toBe(vat.vatSek);
      expect(netOre / 100).toBe(vat.netSek);
      expect(vatOre + netOre).toBe(amountSek * 100);
      // Twice the distance from the exact VAT is at most one öre, and a tie went up.
      const twiceError =
        2n * BigInt(vatOre) * denominator - 2n * BigInt(amountSek * 100) * rateNumerator;
      expect(twiceError <= denominator && twiceError > -denominator).toBe(true);
    }
  }
});

test("amounts read as Swedish kronor in each language", () => {
  expect(formatSek("sv", 1650)).toBe("1 650,00 kr");
  expect(formatSek("en", 1650)).toBe("SEK 1,650.00");
  expect(formatSek("sv", 93.4)).toBe("93,40 kr");
  expect(formatSek("en", 1_234_567.5)).toBe("SEK 1,234,567.50");
  expect(formatSek("sv", 960)).toBe("960,00 kr");
  expect(formatSek("sv", 0.07)).toBe("0,07 kr");
  expect(formatSek("sv", 1556.6)).toBe("1 556,60 kr");
});

test("a receipt copies the seller, the buyer, the course and the payment", () => {
  expect(buildReceipt(input({}))).toEqual({
    amountSek: 1650,
    bookingReference: "Q2MXHP",
    buyerName: "Anna Andersson",
    creditsNumber: null,
    issuedAt: Date.UTC(2027, 0, 14, 9, 32, 30),
    item: {
      courseKind: "mammatraning",
      courseTitle: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
      sessionCount: 12,
      sessions: [
        { endTime: "11:00", startTime: "10:00", weekday: 2 },
        { endTime: "11:00", startTime: "10:00", weekday: 4 },
      ],
      sessionsPerWeek: 2,
      startDate: "2027-01-19",
      weeks: 6,
    },
    kind: "sale",
    number: "2027-001",
    payment: { method: "bankgiro", paidOn: "2027-01-12" },
    // The organisation number stays sealed in the stored copy.
    seller: {
      addressLines: ["Exempelgatan 1", "211 00 Malmö"],
      approvedForFSkatt: true,
      name: "Sofie Exempelsson",
      organisationNumberEncrypted: "v1.sealed.text",
    },
    vat: { netSek: 1556.6, ratePercent: 6, registered: true, vatSek: 93.4 },
  });
});

test("the number of sessions is the session days a week times the weeks", () => {
  expect(buildReceipt(input({})).item.sessionCount).toBe(12);
  const oneDay = buildReceipt(input({ amountSek: 960, sessionIds: ["thu"], sessionsPerWeek: 1 }));
  expect(oneDay.item.sessionCount).toBe(6);
  expect(oneDay.item.sessions).toEqual([{ endTime: "11:00", startTime: "10:00", weekday: 4 }]);
});

test("the Swedish receipt names every field", () => {
  expect(receiptView(printed({}), "sv")).toEqual({
    heading: "Kvitto",
    note: expect.stringContaining("friskvårdsbidrag"),
    rows: [
      ["Kvittonummer", "2027-001"],
      ["Kvittodatum", "14 januari 2027"],
      ["Säljare", "Sofie Exempelsson\nExempelgatan 1\n211 00 Malmö"],
      ["Organisationsnummer", "900101-9802"],
      ["Momsreg.nr", "SE900101980201"],
      ["F-skatt", "Godkänd för F-skatt"],
      ["Köpare", "Anna Andersson"],
      [
        "Avser",
        [
          "Mammaträning: Mammaträning vår",
          "Start 19 januari 2027, 6 veckor",
          "Tisdagar 10:00–11:00",
          "Torsdagar 10:00–11:00",
          "12 pass (2 per vecka)",
        ].join("\n"),
      ],
      ["Belopp", "1 650,00 kr"],
      ["varav moms (6%)", "93,40 kr (1 556,60 kr exkl. moms)"],
      ["Betalningsdatum", "12 januari 2027"],
      ["Betalsätt", "Bankgiro"],
      ["Bokningsnummer", "Q2MXHP"],
    ],
  });
});

test("the English receipt names every field", () => {
  expect(
    receiptView(printed({ payment: { method: "swish", paidOn: "2027-01-12" } }), "en"),
  ).toEqual({
    heading: "Receipt",
    note: expect.stringContaining("receipt"),
    rows: [
      ["Receipt number", "2027-001"],
      ["Receipt date", "14 January 2027"],
      ["Seller", "Sofie Exempelsson\nExempelgatan 1\n211 00 Malmö"],
      ["Organisation number", "900101-9802"],
      ["VAT number", "SE900101980201"],
      ["F-tax", "Approved for F-tax (godkänd för F-skatt)"],
      ["Buyer", "Anna Andersson"],
      [
        "For",
        [
          "Postnatal training: Postnatal training, spring",
          "Starts 19 January 2027, 6 weeks",
          "Tuesdays 10:00–11:00",
          "Thursdays 10:00–11:00",
          "12 sessions (2 per week)",
        ].join("\n"),
      ],
      ["Amount", "SEK 1,650.00"],
      ["of which VAT (6%)", "SEK 93.40 (SEK 1,556.60 excl. VAT)"],
      ["Payment date", "12 January 2027"],
      ["Payment method", "Swish"],
      ["Booking reference", "Q2MXHP"],
    ],
  });
});

test("a seller who isn't VAT-registered or F-skatt approved gets a receipt that says so", () => {
  const seller: StoredSeller = { ...SOFIE, approvedForFSkatt: false, vat: { registered: false } };
  const receipt = printed({ seller });
  const sv = receiptView(receipt, "sv").rows;
  expect(sv).toContainEqual(["Moms", "Ingen moms debiteras"]);
  expect(sv.map(([label]) => label)).not.toContain("F-skatt");
  // No VAT number either: she has none.
  expect(sv.map(([label]) => label)).not.toContain("Momsreg.nr");
  const en = receiptView(receipt, "en").rows;
  expect(en).toContainEqual(["VAT", "No VAT charged"]);
  expect(en.map(([label]) => label)).not.toContain("VAT number");
});

test("the VAT number is SE, the organisation number's ten digits and 01", () => {
  expect(vatNumber("556677-8899")).toBe("SE556677889901");
  expect(vatNumber("900101-9802")).toBe("SE900101980201");
});

/** A single class: one week, one session, on Tuesday 29 December 2026. */
function singleClass(): ReceiptInput["course"] {
  return {
    kind: "tjejtraning",
    sessions: [{ endTime: "19:15", id: "tue", startTime: "18:00", weekday: 2 }],
    startDate: "2026-12-29",
    title: { en: "Between-the-holidays class", sv: "Mellandagspass" },
    weeks: 1,
  };
}

test("a single class is named by its date, never as a course of one week", () => {
  const receipt = printed({
    amountSek: 150,
    course: singleClass(),
    sessionIds: ["tue"],
    sessionsPerWeek: 1,
  });
  const item = (locale: "en" | "sv") =>
    receiptView(receipt, locale).rows.find(([label]) => label === "Avser" || label === "For");

  expect(item("sv")).toEqual([
    "Avser",
    "Tjejträning: Mellandagspass\nTisdag 29 december 2026 18:00–19:15",
  ]);
  expect(item("en")?.[1]).toMatch(
    /^Women's training: Between-the-holidays class\nTuesday,? 29 December 2026 18:00–19:15$/,
  );
  for (const locale of ["sv", "en"] as const) {
    const text = JSON.stringify(receiptView(receipt, locale));
    expect(text).not.toMatch(/1 veckor|1 weeks|Tisdagar|Tuesdays/);
  }
});

test("a single class whose day comes after its start date gets that day's date", () => {
  // The course starts on Tuesday the 29th; its Thursday session is the 31st.
  expect(
    sessionLines("sv", {
      sessions: [{ endTime: "11:00", startTime: "10:00", weekday: 4 }],
      startDate: "2026-12-29",
      weeks: 1,
    }),
  ).toEqual(["Torsdag 31 december 2026 10:00–11:00"]);
  // Sunday, from a Monday start, is six days on.
  expect(
    sessionLines("sv", {
      sessions: [{ endTime: "11:00", startTime: "10:00", weekday: 7 }],
      startDate: "2026-12-28",
      weeks: 1,
    }),
  ).toEqual(["Söndag 3 januari 2027 10:00–11:00"]);
});

test("a price in an email reads like the site's: no öre on whole kronor", () => {
  expect(formatPrice("sv", 1650)).toBe("1 650 kr");
  expect(formatPrice("en", 1650)).toBe("SEK 1,650");
  expect(formatPrice("sv", 150)).toBe("150 kr");
  expect(formatPrice("sv", 1320.5)).toBe("1 320,50 kr");
});
