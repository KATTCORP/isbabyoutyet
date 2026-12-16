import { describe, expect, test } from "vitest";
import {
  cancellableUntil,
  isInsideCancellationWindow,
  platformFee,
  refundAmount,
  sessionAvailability,
  spotsLeft,
  splitPrice,
  statusAfterRefund,
} from "./bookingRules";
import type { OrderMoney } from "./bookingRules";

const HOUR = 3_600_000;

describe("availability", () => {
  const base: Parameters<typeof sessionAvailability>[0] = {
    bookedCount: 3,
    capacity: 4,
    now: 0,
    startsAt: HOUR,
    status: "scheduled",
  };

  test("open, full, started and cancelled", () => {
    expect(sessionAvailability(base)).toBe("open");
    expect(sessionAvailability({ ...base, bookedCount: 4 })).toBe("full");
    expect(sessionAvailability({ ...base, now: HOUR })).toBe("started");
    expect(sessionAvailability({ ...base, status: "cancelled" })).toBe("cancelled");
  });

  test("spots never go below zero", () => {
    expect(spotsLeft({ bookedCount: 3, capacity: 4 })).toBe(1);
    expect(spotsLeft({ bookedCount: 5, capacity: 4 })).toBe(0);
  });
});

describe("cancellation window", () => {
  test("closes the window's hours before the start", () => {
    const startsAt = 100 * HOUR;
    expect(cancellableUntil({ startsAt, windowHours: 24 })).toBe(76 * HOUR);
    expect(isInsideCancellationWindow({ now: 76 * HOUR, startsAt, windowHours: 24 })).toBe(true);
    expect(isInsideCancellationWindow({ now: 76 * HOUR + 1, startsAt, windowHours: 24 })).toBe(
      false,
    );
  });
});

describe("money", () => {
  test("splits a course price in whole öre that add up", () => {
    expect(splitPrice({ parts: 8, totalOre: 160_000 })).toStrictEqual(
      Array.from({ length: 8 }, () => 20_000),
    );
    const shares = splitPrice({ parts: 3, totalOre: 100 });
    expect(shares).toStrictEqual([34, 33, 33]);
  });

  test("the platform fee rounds down", () => {
    expect(platformFee({ feeBasisPoints: 0, totalOre: 20_000 })).toBe(0);
    expect(platformFee({ feeBasisPoints: 300, totalOre: 1999 })).toBe(59);
  });

  const paid: OrderMoney = { refundedOre: 0, status: "paid", totalOre: 160_000 };

  test("refund choices", () => {
    expect(refundAmount({ choice: { kind: "full" }, fullOre: 20_000, order: paid })).toStrictEqual({
      amountOre: 20_000,
    });
    expect(refundAmount({ choice: { kind: "none" }, fullOre: 20_000, order: paid })).toStrictEqual({
      amountOre: 0,
    });
    expect(
      refundAmount({ choice: { amountOre: 5000, kind: "partial" }, fullOre: 20_000, order: paid }),
    ).toStrictEqual({ amountOre: 5000 });
    expect(
      refundAmount({
        choice: { kind: "full" },
        fullOre: 20_000,
        order: { ...paid, refundedOre: 150_000, status: "partiallyRefunded" },
      }),
    ).toStrictEqual({ amountOre: 10_000 });
  });

  test("a partial refund must fit what is left, in whole öre", () => {
    for (const amountOre of [-1, 0.5, 160_001]) {
      expect(
        refundAmount({ choice: { amountOre, kind: "partial" }, fullOre: 0, order: paid }),
      ).toStrictEqual({
        error: "REFUND_TOO_LARGE",
      });
    }
  });

  test("an unpaid order refunds nothing", () => {
    expect(
      refundAmount({
        choice: { kind: "full" },
        fullOre: 20_000,
        order: { ...paid, status: "pending" },
      }),
    ).toStrictEqual({ amountOre: 0 });
  });

  test("the order's status after a refund", () => {
    expect(statusAfterRefund({ ...paid, refundedOre: 0 })).toBe("paid");
    expect(statusAfterRefund({ ...paid, refundedOre: 1 })).toBe("partiallyRefunded");
    expect(statusAfterRefund({ ...paid, refundedOre: 160_000 })).toBe("refunded");
    expect(statusAfterRefund({ ...paid, refundedOre: 0, status: "pending" })).toBe("pending");
  });
});
