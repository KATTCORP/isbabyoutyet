/**
 * Booking arithmetic with no database: spots, the cancellation window, and
 * how money splits over a course's sessions. Amounts are integer minor units
 * (öre for SEK).
 */
import { HOUR_MS } from "./zonedTime";

export type Availability = "open" | "full" | "cancelled" | "started";

/** What a schedule row shows for a session. */
export function sessionAvailability(opts: {
  bookedCount: number;
  capacity: number;
  now: number;
  startsAt: number;
  status: "cancelled" | "scheduled";
}): Availability {
  if (opts.status === "cancelled") {
    return "cancelled";
  }
  if (opts.startsAt <= opts.now) {
    return "started";
  }
  return opts.bookedCount >= opts.capacity ? "full" : "open";
}

export function spotsLeft(opts: { bookedCount: number; capacity: number }): number {
  return Math.max(0, opts.capacity - opts.bookedCount);
}

/** The last instant a client may cancel themselves: the window before the start. */
export function cancellableUntil(opts: { startsAt: number; windowHours: number }): number {
  return opts.startsAt - opts.windowHours * HOUR_MS;
}

export function isInsideCancellationWindow(opts: {
  now: number;
  startsAt: number;
  windowHours: number;
}): boolean {
  return opts.now <= cancellableUntil(opts);
}

/**
 * Splits `totalOre` over `parts` sessions in whole öre; the first sessions
 * carry the remainder, so the shares always add up to the total.
 */
export function splitPrice(opts: { parts: number; totalOre: number }): Array<number> {
  const base = Math.floor(opts.totalOre / opts.parts);
  const remainder = opts.totalOre - base * opts.parts;
  return Array.from({ length: opts.parts }, (_, index) => base + (index < remainder ? 1 : 0));
}

/** The platform's cut of an order, rounded down to whole öre. */
export function platformFee(opts: { feeBasisPoints: number; totalOre: number }): number {
  return Math.floor((opts.totalOre * opts.feeBasisPoints) / 10_000);
}

export type RefundChoice =
  | { kind: "full" }
  | { amountOre: number; kind: "partial" }
  | { kind: "none" };

export type OrderMoney = {
  refundedOre: number;
  status: "cancelled" | "paid" | "partiallyRefunded" | "pending" | "refunded";
  totalOre: number;
};

/**
 * The öre a refund choice returns. `full` is `fullOre` (one booking's share,
 * or what is left of a whole order), capped at what the order still holds;
 * `partial` must fit in it. An unpaid order refunds nothing.
 */
export function refundAmount(opts: {
  choice: RefundChoice;
  fullOre: number;
  order: OrderMoney;
}): { amountOre: number } | { error: "REFUND_TOO_LARGE" } {
  if (opts.order.status !== "paid" && opts.order.status !== "partiallyRefunded") {
    return { amountOre: 0 };
  }
  const refundable = opts.order.totalOre - opts.order.refundedOre;
  switch (opts.choice.kind) {
    case "none": {
      return { amountOre: 0 };
    }
    case "full": {
      return { amountOre: Math.min(opts.fullOre, refundable) };
    }
    case "partial": {
      const amount = opts.choice.amountOre;
      if (!Number.isInteger(amount) || amount < 0 || amount > refundable) {
        return { error: "REFUND_TOO_LARGE" };
      }
      return { amountOre: amount };
    }
  }
}

/** The order's status once `refundedOre` has been returned. */
export function statusAfterRefund(order: {
  refundedOre: number;
  status: OrderMoney["status"];
  totalOre: number;
}): OrderMoney["status"] {
  if (order.status !== "paid" && order.status !== "partiallyRefunded") {
    return order.status;
  }
  if (order.refundedOre <= 0) {
    return "paid";
  }
  return order.refundedOre >= order.totalOre ? "refunded" : "partiallyRefunded";
}
