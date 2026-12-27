import { buildReceipt, openedReceipt, receiptView } from "@strongbysofie/backend/src/receipts";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { SupportedLocale } from "@strongbysofie/backend/src/i18n";
import { unzipSync } from "fflate";
import { extractText } from "unpdf";
import { expect, test } from "vitest";

import { receiptFile, receiptsZip } from "@/lib/receipt-pdf";
import type { PrintableReceipt } from "@/lib/receipt-pdf";

type Sample = {
  readonly addressLines: Array<string>;
  readonly buyerName: string;
  readonly locale: SupportedLocale;
  readonly number: string;
  readonly paidOn: string;
};

/** A made-up receipt, worded by the backend's own `receiptView`. */
function receipt(sample: Sample): PrintableReceipt {
  const course = PLACEHOLDER_COURSES[0];
  if (!course) {
    throw new Error("expected a placeholder course");
  }
  const stored = buildReceipt({
    amountSek: 1650,
    bookingReference: "Q2MXHP",
    buyerName: sample.buyerName,
    course,
    issuedAt: Date.UTC(2027, 0, 14, 9, 32, 30),
    number: sample.number,
    payment: { method: "swish", paidOn: sample.paidOn },
    seller: {
      addressLines: sample.addressLines,
      approvedForFSkatt: true,
      name: "Sofie Exempelsson",
      organisationNumberEncrypted: "v1.sealed.text",
      vat: { ratePercent: 6, registered: true },
    },
    sessionIds: ["tue", "thu"],
    sessionsPerWeek: 2,
  });
  const view = receiptView(
    openedReceipt({ organisationNumber: "000000-0000", receipt: stored }),
    sample.locale,
  );
  return {
    heading: view.heading,
    locale: sample.locale,
    number: sample.number,
    paidOn: sample.paidOn,
    rows: view.rows.map(([label, value]) => ({ label, value })),
  };
}

const ADDRESS = ["Exempelgatan 1", "211 00 Malmö"];

/** What each page of a PDF says, its line breaks and runs of spaces as one space. */
async function pagesOf(pdf: Uint8Array) {
  const { text } = await extractText(pdf);
  return text.map((page) => page.replaceAll(/\s+/g, " "));
}

/** The one page of `sample`'s PDF. */
async function pageOf(sample: PrintableReceipt) {
  const file = await receiptFile(sample);
  const [page, ...more] = await pagesOf(new Uint8Array(await file.blob.arrayBuffer()));
  expect(more).toEqual([]);
  return page ?? "";
}

test("many receipts are a zip with a one-page PDF each, in a folder for the month it was paid", async () => {
  const receipts = [
    receipt({
      addressLines: ADDRESS,
      buyerName: "Åsa Öberg-Łukaszewska Şahin Yıldızoğlu",
      locale: "sv",
      number: "2027-999",
      paidOn: "2027-01-31",
    }),
    receipt({
      addressLines: ADDRESS,
      buyerName: "Олена Приклад",
      locale: "en",
      number: "2027-1000",
      paidOn: "2027-02-01",
    }),
  ];

  const zip = await receiptsZip(receipts);

  expect(zip.type).toBe("application/zip");
  const entries = Object.entries(unzipSync(new Uint8Array(await zip.arrayBuffer())));
  expect(entries.map(([path]) => path)).toEqual([
    "2027-01/kvitto-2027-999.pdf",
    "2027-02/kvitto-2027-1000.pdf",
  ]);
  const pages = await Promise.all(entries.map(async ([, pdf]) => await pagesOf(pdf)));
  expect(pages.map((texts) => texts.length)).toEqual([1, 1]);
  // Every row of the email, in its language.
  for (const [index, printed] of receipts.entries()) {
    for (const row of printed.rows) {
      expect(pages[index]?.[0]).toContain(`${row.label} ${row.value.replaceAll(/\s+/g, " ")}`);
    }
  }
});

test("a zip that would lose a receipt to another's name isn't made", async () => {
  const twice = receipt({
    addressLines: ADDRESS,
    buyerName: "Bea Berg",
    locale: "sv",
    number: "2027-001",
    paidOn: "2027-01-12",
  });

  await expect(receiptsZip([twice, twice])).rejects.toThrow("Two receipts are numbered 2027-001");
});

test("a name prints as typed, but for emoji and letters no font has", async () => {
  const page = await pageOf(
    receipt({
      addressLines: ADDRESS,
      buyerName: "A\u030Asa Nguyễn 💛 Αβ",
      locale: "sv",
      number: "2027-001",
      paidOn: "2027-01-12",
    }),
  );

  expect(page).toContain("Köpare Åsa Nguyễn ?? Avser");
});

test("the longest name and address still fit one page, nothing lost", async () => {
  const page = await pageOf(
    receipt({
      addressLines: Array.from({ length: 4 }, () => "Långa Exempelgatan ".repeat(5).trim()),
      buyerName: "W".repeat(100),
      locale: "sv",
      number: "2027-001",
      paidOn: "2027-01-12",
    }),
  );

  expect(page.replaceAll(" ", "")).toContain(`Köpare${"W".repeat(100)}Avser`);
});
