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
    payment: { swishNumber: " 123 467 93 04 " },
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
      payment: { swishNumber: "1234679304" },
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

test("a Swish Handel number is required: every booking's payment goes to it", () => {
  for (const swishNumber of ["", "070-174 06 99", "+46 70 174 06 99", "123 456"]) {
    expect(checkSeller(seller({ payment: { swishNumber } }))).toEqual({
      ok: false,
      problems: ["SWISH_INVALID"],
    });
  }
  expect(checkSeller(seller({ payment: { swishNumber: "123-123 45 67" } }))).toMatchObject({
    ok: true,
    seller: { payment: { swishNumber: "1231234567" } },
  });
});
