import { expect, test } from "vitest";
import { checkSeller } from "./seller";
import type { Seller } from "./seller";

function seller(overrides: Partial<Seller> = {}): Seller {
  return {
    addressLines: [" Exempelgatan 1 ", "", "211 00 Malmö"],
    approvedForFSkatt: true,
    name: "  Sofie Exempelsson ",
    // From Skatteverket's published test numbers, as a sole trader would type it.
    organisationNumber: "18900101-9802",
    payment: { bankgiro: null, swish: null, termsDays: 10 },
    vat: { ratePercent: 6, registered: true },
    ...overrides,
  };
}

test("accepted details are tidied: trimmed, empty lines dropped, the number as NNNNNN-NNNN", () => {
  expect(checkSeller(seller())).toEqual({
    ok: true,
    seller: {
      addressLines: ["Exempelgatan 1", "211 00 Malmö"],
      approvedForFSkatt: true,
      name: "Sofie Exempelsson",
      organisationNumber: "900101-9802",
      payment: { bankgiro: null, swish: null, termsDays: 10 },
      vat: { ratePercent: 6, registered: true },
    },
  });
  expect(
    checkSeller(seller({ approvedForFSkatt: false, vat: { registered: false } })),
  ).toMatchObject({ ok: true, seller: { approvedForFSkatt: false, vat: { registered: false } } });
});

test("a name, an address, a real organisation number and a real VAT rate are required", () => {
  expect(
    checkSeller(
      seller({
        addressLines: [" ", ""],
        name: " ",
        organisationNumber: "900101-9803",
        vat: { ratePercent: 0, registered: true },
      }),
    ),
  ).toEqual({
    ok: false,
    problems: [
      "NAME_MISSING",
      "ADDRESS_MISSING",
      "ORGANISATION_NUMBER_INVALID",
      "VAT_RATE_INVALID",
    ],
  });
  expect(checkSeller(seller({ vat: { ratePercent: 100, registered: true } }))).toEqual({
    ok: false,
    problems: ["VAT_RATE_INVALID"],
  });
  expect(checkSeller(seller({ addressLines: ["1", "2", "3", "4", "5"] }))).toEqual({
    ok: false,
    problems: ["ADDRESS_MISSING"],
  });
});

test("bankgiro and Swish are optional, and tidied to how they are written when given", () => {
  expect(
    checkSeller(seller({ payment: { bankgiro: " ", swish: "", termsDays: 10 } })),
  ).toMatchObject({
    ok: true,
    seller: { payment: { bankgiro: null, swish: null, termsDays: 10 } },
  });
  for (const [bankgiro, written] of [
    ["5050-1055", "5050-1055"],
    ["50501055", "5050-1055"],
    ["000-0000", "000-0000"],
    [" 123 4566 ", "123-4566"],
  ] as const) {
    expect(
      checkSeller(seller({ payment: { bankgiro, swish: null, termsDays: 10 } })),
    ).toMatchObject({ ok: true, seller: { payment: { bankgiro: written } } });
  }
  for (const [swish, written] of [
    ["1231234567", "123 123 45 67"],
    ["123-123 45 67", "123 123 45 67"],
    ["070-174 06 99", "070-174 06 99"],
    ["+46 70 174 06 99", "070-174 06 99"],
  ] as const) {
    expect(
      checkSeller(seller({ payment: { bankgiro: null, swish, termsDays: 30 } })),
    ).toMatchObject({ ok: true, seller: { payment: { swish: written, termsDays: 30 } } });
  }
});

test("a bankgiro number needs its check digit, Swish a Swish number or a Swedish mobile, terms 1–60 days", () => {
  expect(
    checkSeller(
      seller({ payment: { bankgiro: "5050-1056", swish: "040-12 34 56", termsDays: 0 } }),
    ),
  ).toEqual({
    ok: false,
    problems: ["BANKGIRO_INVALID", "SWISH_INVALID", "PAYMENT_TERMS_INVALID"],
  });
  for (const bankgiro of ["12-3456", "12345-6789", "123-456", "abc-defg"]) {
    expect(checkSeller(seller({ payment: { bankgiro, swish: null, termsDays: 10 } }))).toEqual({
      ok: false,
      problems: ["BANKGIRO_INVALID"],
    });
  }
  for (const swish of ["123 456", "+44 7700 900123", "0701234"]) {
    expect(checkSeller(seller({ payment: { bankgiro: null, swish, termsDays: 10 } }))).toEqual({
      ok: false,
      problems: ["SWISH_INVALID"],
    });
  }
  for (const termsDays of [61, 2.5, -1]) {
    expect(checkSeller(seller({ payment: { bankgiro: null, swish: null, termsDays } }))).toEqual({
      ok: false,
      problems: ["PAYMENT_TERMS_INVALID"],
    });
  }
});
