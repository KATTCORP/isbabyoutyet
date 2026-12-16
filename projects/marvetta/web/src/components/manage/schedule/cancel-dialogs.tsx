import type { RefundChoice } from "@marvetta/backend/src/bookingRules";
import { refundAmount } from "@marvetta/backend/src/bookingRules";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "cn";
import { useWatch } from "react-hook-form";
import { z } from "zod";

import { Form, FormGuardProvider, SubmitButton, useZodForm } from "@/components/Form";
import { isActive } from "@/components/manage/schedule/session-sheet";
import type { RosterEntry, SessionDetail } from "@/components/manage/schedule/session-sheet";
import { formatMoney, localized } from "@/lib/format";
import type { OverlayControl } from "@/lib/overlay-nav";
import { m } from "@/paraglide/messages";

/** What a full refund returns for one seat: its share, capped at what the order still holds. */
function fullRefundOre(entry: RosterEntry): number {
  const amount = refundAmount({
    choice: { kind: "full" },
    fullOre: entry.booking.priceOre,
    order: entry.order,
  });
  return "error" in amount ? 0 : amount.amountOre;
}

/** The most a partial refund may return: what the order still holds, or 0 unpaid. */
function refundableOre(entry: RosterEntry): number {
  const paid = entry.order.status === "paid" || entry.order.status === "partiallyRefunded";
  return paid ? entry.order.totalOre - entry.order.refundedOre : 0;
}

/**
 * "120", "120,50" or "120.5" in kronor / pounds → öre / pence, or NaN.
 *
 * @internal exported for tests
 */
export function parseMajorUnits(value: string): number {
  const normalized = value.trim().replaceAll(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return Number.NaN;
  }
  return Math.round(Number(normalized) * 100);
}

type RefundKind = RefundChoice["kind"];

function refundSchema(maxOre: number) {
  return z
    .object({ amount: z.string(), refund: z.enum(["full", "partial", "none"]) })
    .superRefine((values, context) => {
      if (values.refund !== "partial") {
        return;
      }
      const ore = parseMajorUnits(values.amount);
      if (!Number.isFinite(ore) || ore <= 0 || ore > maxOre) {
        context.addIssue({
          code: "custom",
          message: m.roster_refund_amount_invalid(),
          path: ["amount"],
        });
      }
    })
    .transform((values): RefundChoice => {
      if (values.refund === "partial") {
        return { amountOre: parseMajorUnits(values.amount), kind: "partial" };
      }
      return values.refund === "full" ? { kind: "full" } : { kind: "none" };
    });
}

/**
 * Cancel one person's seat: refund their share, part of it, or nothing.
 * An unpaid booking (pay at the studio) just goes.
 *
 * @internal
 */
export function CancelBookingDialogView(props: {
  currency: string;
  entry: RosterEntry;
  onSubmit: (refund: RefundChoice) => Promise<void>;
  overlay: OverlayControl;
}) {
  const maxOre = refundableOre(props.entry);
  const fullOre = fullRefundOre(props.entry);
  const paid = maxOre > 0;
  const form = useZodForm({
    defaultValues: { amount: "", refund: paid ? "full" : "none" },
    schema: refundSchema(maxOre),
  });
  const refund = useWatch({ control: form.control, name: "refund" });
  const money = (ore: number) => formatMoney({ currency: props.currency, ore });
  const options: ReadonlyArray<{ hint: string; kind: RefundKind; label: string }> = [
    { hint: money(fullOre), kind: "full", label: m.roster_refund_full() },
    {
      hint: m.roster_refund_partial_hint({ max: money(maxOre) }),
      kind: "partial",
      label: m.roster_refund_partial(),
    },
    { hint: m.roster_refund_none_hint(), kind: "none", label: m.roster_refund_none() },
  ];

  return (
    <Dialog {...props.overlay.rootProps}>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-semibold">
            {m.roster_cancel_booking_title({ name: props.entry.customer.name })}
          </DialogTitle>
          <DialogDescription>
            {paid ? m.roster_cancel_booking_paid() : m.roster_cancel_booking_unpaid()}
          </DialogDescription>
        </DialogHeader>
        <FormGuardProvider guard={props.overlay.guard}>
          <Form form={form} handleSubmit={props.onSubmit}>
            <div className="flex flex-col gap-4">
              {paid ? (
                <FormField
                  control={form.control}
                  name="refund"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>{m.roster_refund_label()}</FormLabel>
                      <div className="flex flex-col gap-2" role="radiogroup">
                        {options.map((option) => (
                          <button
                            aria-checked={field.field.value === option.kind}
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                              field.field.value === option.kind
                                ? "border-foreground bg-card shadow-sm"
                                : "border-border hover:border-foreground/30",
                            )}
                            key={option.kind}
                            onClick={() => {
                              field.field.onChange(option.kind);
                            }}
                            role="radio"
                            type="button"
                          >
                            <span className="text-sm font-semibold">{option.label}</span>
                            <span className="text-xs text-muted-foreground">{option.hint}</span>
                          </button>
                        ))}
                      </div>
                    </FormItem>
                  )}
                />
              ) : null}
              {refund === "partial" ? (
                <FormField
                  control={form.control}
                  name="amount"
                  render={(field) => (
                    <FormItem>
                      <FormLabel>
                        {m.roster_refund_amount_label({ currency: props.currency })}
                      </FormLabel>
                      <FormControl>
                        <Input autoFocus inputMode="decimal" {...field.field} />
                      </FormControl>
                      <FormDescription>
                        {m.roster_refund_partial_hint({ max: money(maxOre) })}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
              <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button onClick={props.overlay.close} type="button" variant="ghost">
                  {m.roster_keep_booking()}
                </Button>
                <SubmitButton variant="destructive">
                  {m.roster_cancel_booking_confirm()}
                </SubmitButton>
              </div>
            </div>
          </Form>
        </FormGuardProvider>
      </DialogContent>
    </Dialog>
  );
}

const reasonSchema = z.object({ reason: z.string().trim().max(500) });

/**
 * Cancel the whole session (a sick day): everyone booked gets their share
 * back and a cancellation in their calendar; the queue closes.
 *
 * @internal
 */
export function CancelSessionDialogView(props: {
  currency: string;
  detail: SessionDetail;
  onSubmit: (reason: string) => Promise<void>;
  overlay: OverlayControl;
}) {
  const form = useZodForm({ defaultValues: { reason: "" }, schema: reasonSchema });
  const booked = props.detail.roster.filter(isActive);
  const refundOre = booked.reduce((sum, entry) => sum + fullRefundOre(entry), 0);

  return (
    <Dialog {...props.overlay.rootProps}>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-semibold">
            {m.roster_cancel_session_title({ title: localized(props.detail.offering.title) })}
          </DialogTitle>
          <DialogDescription>
            {booked.length === 0
              ? m.roster_cancel_session_nobody()
              : m.roster_cancel_session_body({
                  amount: formatMoney({ currency: props.currency, ore: refundOre }),
                  count: booked.length,
                })}
          </DialogDescription>
        </DialogHeader>
        <FormGuardProvider guard={props.overlay.guard}>
          <Form
            form={form}
            handleSubmit={async (values) => {
              await props.onSubmit(values.reason);
            }}
          >
            <div className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="reason"
                render={(field) => (
                  <FormItem>
                    <FormLabel>{m.roster_cancel_reason_label()}</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={m.roster_cancel_reason_placeholder()}
                        rows={3}
                        {...field.field}
                      />
                    </FormControl>
                    <FormDescription>{m.roster_cancel_reason_hint()}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button onClick={props.overlay.close} type="button" variant="ghost">
                  {m.roster_keep_session()}
                </Button>
                <SubmitButton variant="destructive">
                  {m.roster_cancel_session_confirm()}
                </SubmitButton>
              </div>
            </div>
          </Form>
        </FormGuardProvider>
      </DialogContent>
    </Dialog>
  );
}
