/**
 * The pricing page's numbers: Marvetta's fee per paid booking (the
 * backend's default for a new studio) and an estimate of Stripe's card fee,
 * and the calculator that turns a coach's month into what they keep.
 *
 * DRAFT: the owner confirms the fee and the Stripe estimate before launch.
 */
import { DEFAULT_FEE_BASIS_POINTS } from "@marvetta/backend/src/studioOptions";

/** Marvetta's share of each paid booking, in basis points (100 = 1 %). */
export const MARVETTA_FEE_BASIS_POINTS = DEFAULT_FEE_BASIS_POINTS;

/**
 * Stripe's standard price for EEA cards on a Swedish account, 1.5 % + 1.80 kr
 * (stripe.com/se/pricing). An estimate: Swish, other cards and currencies
 * differ, and Stripe charges it, not Marvetta.
 */
export const STRIPE_CARD_FEE = {
  basisPoints: 150,
  fixedOre: 180,
} as const satisfies FeeRates["stripe"];

export type FeeRates = {
  marvettaBasisPoints: number;
  stripe: { basisPoints: number; fixedOre: number };
};

/** @internal exported for tests */
export const STANDARD_RATES: FeeRates = {
  marvettaBasisPoints: MARVETTA_FEE_BASIS_POINTS,
  stripe: STRIPE_CARD_FEE,
};

/**
 * Founding coaches pay no Marvetta fee; Stripe's still applies.
 *
 * @internal exported for tests
 */
export const FOUNDING_RATES: FeeRates = { ...STANDARD_RATES, marvettaBasisPoints: 0 };

/** A month of paid bookings, in öre. */
export type MonthEstimate = {
  bookings: number;
  grossOre: number;
  marvettaFeeOre: number;
  netOre: number;
  stripeFeeOre: number;
};

/**
 * `amount` × `basisPoints` / 10 000, rounded to the nearest öre.
 *
 * @internal exported for tests
 */
export function basisPointsOf(amountOre: number, basisPoints: number): number {
  return Math.round((amountOre * basisPoints) / 10_000);
}

/**
 * What a coach selling `bookingsPerMonth` paid bookings at `priceOre` each
 * takes in, pays in fees and keeps. Fees are per booking, rounded per
 * booking, as they would be charged. Negative or fractional inputs count as
 * whole bookings and öre, never below zero.
 *
 * @internal exported for tests
 */
export function estimateMonth(
  input: { bookingsPerMonth: number; priceOre: number },
  rates: FeeRates,
): MonthEstimate {
  const bookings = Math.max(0, Math.floor(input.bookingsPerMonth));
  const price = Math.max(0, Math.round(input.priceOre));
  const marvettaPerBooking = basisPointsOf(price, rates.marvettaBasisPoints);
  const stripePerBooking =
    price === 0 ? 0 : basisPointsOf(price, rates.stripe.basisPoints) + rates.stripe.fixedOre;
  const grossOre = bookings * price;
  const marvettaFeeOre = bookings * marvettaPerBooking;
  const stripeFeeOre = bookings * stripePerBooking;
  return {
    bookings,
    grossOre,
    marvettaFeeOre,
    netOre: grossOre - marvettaFeeOre - stripeFeeOre,
    stripeFeeOre,
  };
}

/** The fee as people read it: 300 → "3", 250 → "2.5" (the caller adds the % sign). */
export function percentOf(basisPoints: number): number {
  return basisPoints / 100;
}

/** The calculator's inputs, as the URL carries them (`/pricing?price=200&bookings=120`). */
export type CalculatorInput = {
  /** Paid bookings per month. */
  bookings: number;
  founding: boolean;
  /** Price per booking, in whole kronor. */
  priceKr: number;
};

export const CALCULATOR_DEFAULTS: CalculatorInput = {
  bookings: 120,
  founding: false,
  priceKr: 200,
};

export const CALCULATOR_LIMITS = { bookings: 2000, priceKr: 20_000 } as const satisfies Pick<
  CalculatorInput,
  "bookings" | "priceKr"
>;

/**
 * A number for the calculator (the URL's, already parsed): whole and inside
 * 0…`max`; missing or not a number is `fallback`.
 */
export function calculatorNumber(
  value: number | undefined,
  limits: { fallback: number; max: number },
): number {
  if (value === undefined || !Number.isFinite(value)) {
    return limits.fallback;
  }
  return Math.min(limits.max, Math.max(0, Math.round(value)));
}

/** The calculator's month for `input`. */
export function calculatorEstimate(input: CalculatorInput): MonthEstimate {
  return estimateMonth(
    { bookingsPerMonth: input.bookings, priceOre: input.priceKr * 100 },
    input.founding ? FOUNDING_RATES : STANDARD_RATES,
  );
}
