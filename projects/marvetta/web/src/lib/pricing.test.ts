import { describe, expect, test } from "vitest";

import {
  basisPointsOf,
  CALCULATOR_DEFAULTS,
  calculatorEstimate,
  calculatorNumber,
  estimateMonth,
  FOUNDING_RATES,
  MARVETTA_FEE_BASIS_POINTS,
  percentOf,
  STANDARD_RATES,
} from "@/lib/pricing";

describe("fees", () => {
  test("Marvetta's fee is the backend's default for a new studio: 3 %", () => {
    expect(MARVETTA_FEE_BASIS_POINTS).toBe(300);
    expect(percentOf(MARVETTA_FEE_BASIS_POINTS)).toBe(3);
    expect(percentOf(250)).toBe(2.5);
  });

  test("basis points of an amount, rounded to the öre", () => {
    expect(basisPointsOf(20_000, 300)).toBe(600);
    expect(basisPointsOf(12_345, 150)).toBe(185);
    expect(basisPointsOf(0, 300)).toBe(0);
  });
});

describe("estimateMonth", () => {
  test("120 drop-ins at 200 kr: 24 000 kr in, 720 kr to Marvetta, Stripe's per-card fee, the rest kept", () => {
    expect(estimateMonth({ bookingsPerMonth: 120, priceOre: 20_000 }, STANDARD_RATES)).toEqual({
      bookings: 120,
      grossOre: 2_400_000,
      marvettaFeeOre: 72_000,
      netOre: 2_400_000 - 72_000 - 120 * (300 + 180),
      stripeFeeOre: 120 * (300 + 180),
    });
  });

  test("a founding coach pays no Marvetta fee, only Stripe's", () => {
    const estimate = estimateMonth({ bookingsPerMonth: 10, priceOre: 120_000 }, FOUNDING_RATES);
    expect(estimate.marvettaFeeOre).toBe(0);
    expect(estimate.stripeFeeOre).toBe(10 * (1800 + 180));
    expect(estimate.netOre).toBe(1_200_000 - 19_800);
  });

  test("free sessions cost nothing, and odd inputs count as whole, non-negative bookings", () => {
    expect(estimateMonth({ bookingsPerMonth: 40, priceOre: 0 }, STANDARD_RATES)).toEqual({
      bookings: 40,
      grossOre: 0,
      marvettaFeeOre: 0,
      netOre: 0,
      stripeFeeOre: 0,
    });
    expect(estimateMonth({ bookingsPerMonth: -3, priceOre: -100 }, STANDARD_RATES).bookings).toBe(
      0,
    );
    expect(
      estimateMonth({ bookingsPerMonth: 2.9, priceOre: 10_000.4 }, STANDARD_RATES),
    ).toMatchObject({
      bookings: 2,
      grossOre: 20_000,
    });
  });
});

describe("the calculator", () => {
  test("keeps numbers whole and within limits, falling back when missing", () => {
    const limits: Parameters<typeof calculatorNumber>[1] = { fallback: 200, max: 20_000 };
    expect(calculatorNumber(350, limits)).toBe(350);
    expect(calculatorNumber(99.6, limits)).toBe(100);
    expect(calculatorNumber(-5, limits)).toBe(0);
    expect(calculatorNumber(1_000_000, limits)).toBe(20_000);
    expect(calculatorNumber(Number.NaN, limits)).toBe(200);
    expect(calculatorNumber(undefined, limits)).toBe(200);
  });

  test("estimates the month in kronor, with the founding rate when ticked", () => {
    expect(calculatorEstimate(CALCULATOR_DEFAULTS).marvettaFeeOre).toBe(72_000);
    expect(calculatorEstimate({ ...CALCULATOR_DEFAULTS, founding: true }).marvettaFeeOre).toBe(0);
  });
});
