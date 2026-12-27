import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import type { PaymentMethod } from "@strongbysofie/backend/src/bookings";
import { isIsoDate } from "@strongbysofie/backend/src/courseRules";
import {
  formatReceiptNumber,
  MAX_RECEIPT_SEQUENCE,
  receiptYear,
} from "@strongbysofie/backend/src/receipts";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { Link } from "@tanstack/react-router";
import { AlertDialogContent } from "@workspace/ui-patterns/overlays";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@workspace/ui/components/input-group";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";
import { useRef } from "react";
import { useFormState, useWatch } from "react-hook-form";
import type { Control, FieldValues } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { PAYMENT_METHODS, paymentMethodLabel } from "@/lib/admin-bookings";
import { bookingAdminErrorCode } from "@/lib/admin-errors";
import type { BookingAdminErrorCode } from "@/lib/admin-errors";
import { useStockholmToday } from "@/lib/use-stockholm-today";
import { m } from "@/paraglide/messages";

/** What `bookings.markPaid` takes. */
type MarkPaidArgs = {
  bookingId: Id<"bookings">;
  method: PaymentMethod;
  /** `YYYY-MM-DD`: the day the money arrived. */
  paidOn: string;
  /** The receipt's place in `paidOn`'s year's series; `null` takes the next. */
  receiptSequence: number | null;
};

/** What Sofie can do with a booking, and the day it was in Stockholm (`YYYY-MM-DD`) when the page loaded. */
export type BookingActions = {
  onCancel: (bookingId: Id<"bookings">) => Promise<void>;
  /** `bookings.letInFree`: `already` says it was let in or paid before. */
  onLetInFree: (bookingId: Id<"bookings">) => Promise<{ already: "free" | "paid" | null }>;
  onMarkPaid: (args: MarkPaidArgs) => Promise<{ alreadyPaid: boolean; receiptNumber: string }>;
  /** Each year's receipt series (`bookings.receiptCounters`): its next number. */
  receiptCounters: ReadonlyArray<{ readonly next: number; readonly year: number }>;
  today: string;
};

/** The booking an action is about: enough to call the mutation and name it. */
type ActedOnBooking = { id: Id<"bookings">; participant: { name: string } };

const errorMessages = {
  BOOKING_CANCELLED: m.admin_booking_error_cancelled,
  BOOKING_FREE: m.admin_booking_error_free,
  BOOKING_NOT_FOUND: m.admin_booking_error_not_found,
  BOOKING_PAID: m.admin_booking_error_paid,
  PAID_ON_INVALID: m.admin_booking_error_paid_on,
  RECEIPT_NUMBER_INVALID: m.admin_booking_error_receipt_invalid,
  // `MarkPaidForm` names the number itself.
  RECEIPT_NUMBER_TAKEN: () => m.admin_booking_error_receipt_taken({ number: "" }),
  SELLER_MISSING: m.admin_booking_error_seller_missing,
} as const satisfies Record<BookingAdminErrorCode, () => string>;

/** Why an action failed, as the form's `root` error: the code is its `type`. */
function failure(error: Error) {
  const code = bookingAdminErrorCode(error);
  return {
    message: code === null ? m.admin_booking_error_unknown() : errorMessages[code](),
    type: code ?? "unknown",
  } satisfies { message: string; type: string };
}

/**
 * Why the action failed, under its inputs. Missing seller details link to
 * the page where they are filled in.
 */
function ActionProblem<TValues extends FieldValues, TOutput>(props: {
  control: Control<TValues, unknown, TOutput>;
}) {
  const formState = useFormState({ control: props.control });
  const problem = formState.errors.root;
  if (!problem?.message) {
    return null;
  }
  return (
    <p
      className="rounded-lg border border-destructive/60 bg-destructive/10 p-3 text-sm"
      data-error-code={problem.type}
      role="alert"
    >
      {problem.message}
      {problem.type === "SELLER_MISSING" ? (
        <>
          {" "}
          <Link className={TEXT_LINK} to="/admin/settings">
            {m.admin_booking_error_seller_link()}
          </Link>
        </>
      ) : null}
    </p>
  );
}

/**
 * A day that can be saved: real, and today at the latest. A year typed as
 * "27" is a real date in the year 27, whose receipt would be `27-001`; the
 * site has no bookings from before 2026.
 */
function isPaymentDay(day: string, today: string) {
  return isIsoDate(day) && day >= "2026-01-01" && day <= today;
}

function markPaidSchema() {
  return z.object({
    // Empty until she picks one, like the day: the placeholder is no method.
    method: z
      .string()
      .pipe(z.enum(PAYMENT_METHODS, { error: m.admin_booking_error_method_missing() })),
    // Empty until she picks one, so a date she didn't choose is never saved.
    paidOn: z
      .string()
      .min(1, { abort: true, error: m.admin_booking_error_paid_on_missing() })
      .refine(
        // The clock when it is checked: the page may have been open since yesterday.
        (value) => isPaymentDay(value, stockholmDate(Date.now())),
        m.admin_booking_error_paid_on(),
      ),
    // `null` until she types one: the series' next, taken by the backend.
    receiptSequence: z
      .string()
      .transform((value) => Number(value.trim()))
      .refine(
        (value) => Number.isInteger(value) && value >= 1 && value <= MAX_RECEIPT_SEQUENCE,
        m.admin_booking_error_receipt_invalid(),
      )
      .nullable(),
  });
}

/**
 * "Markera som betald": the day the money arrived and how it came (both
 * empty: she always picks them, as it can't be undone), and the receipt's
 * number: `<year>-` of that day, then the series' next, which Sofie may
 * change (she numbers receipts by hand too). Its field waits for the day,
 * whose year decides the series, and a number she typed goes when the year
 * does.
 * Saving issues the receipt and emails it, and says its number; the booking
 * then shows as paid by itself. A number a receipt already has is refused.
 * Under it, after "eller", "Släpp in gratis" (`LetInFreeButton`) for a
 * participant who isn't to pay.
 */
export function MarkPaidForm(props: { actions: BookingActions; booking: ActedOnBooking }) {
  const today = useStockholmToday(props.actions.today);
  /** The year of the last day picked, which stays while the date is cleared to pick another. */
  const lastYear = useRef<number | null>(null);
  const form = useStandardForm({
    defaultValues: {
      method: "",
      paidOn: "",
      receiptSequence: null,
    },
    schema: markPaidSchema(),
    // Marks a saved booking paid: edits server data, so leaving asks.
    unsaved: "prompt",
  });
  const paidOn = useWatch({ control: form.control, name: "paidOn" });
  // The year whose series the receipt is in; `null` until there is a day that can be saved.
  const year = isPaymentDay(paidOn, today) ? receiptYear(paidOn) : null;
  // Live: once another booking takes it, this one shows the number after.
  const suggested =
    props.actions.receiptCounters.find((counter) => counter.year === year)?.next ?? 1;
  const typed = useWatch({ control: form.control, name: "receiptSequence" });
  // What the receipt will be called, as issued: the typed number when it is one.
  const sequence = typed === null ? suggested : Number(typed);
  const receiptNumber =
    year !== null && Number.isInteger(sequence) && sequence >= 1 && sequence <= MAX_RECEIPT_SEQUENCE
      ? formatReceiptNumber({ sequence, year })
      : null;
  return (
    <details className="rounded-lg border border-border open:bg-card" data-mark-paid="">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold text-primary">
        {m.admin_booking_mark_paid()}
      </summary>
      <div className="border-t border-border p-4">
        <Form
          confirm={null}
          form={form}
          handleSubmit={async (values) => {
            await props.actions.onMarkPaid({ bookingId: props.booking.id, ...values }).then(
              (answer) => {
                toast.success(m.admin_booking_paid_toast({ number: answer.receiptNumber }));
              },
              (error) => {
                const problem = failure(error);
                if (problem.type === "RECEIPT_NUMBER_TAKEN") {
                  const number = formatReceiptNumber({
                    sequence: values.receiptSequence ?? suggested,
                    year: receiptYear(values.paidOn),
                  });
                  form.setError("receiptSequence", {
                    message: m.admin_booking_error_receipt_taken({ number }),
                    type: problem.type,
                  });
                  return;
                }
                form.setError(
                  problem.type === "PAID_ON_INVALID"
                    ? "paidOn"
                    : problem.type === "RECEIPT_NUMBER_INVALID"
                      ? "receiptSequence"
                      : "root",
                  problem,
                );
              },
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
            <FormField
              control={form.control}
              name="paidOn"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.admin_booking_paid_on()}</FormLabel>
                  <FormControl>
                    <Input
                      className="h-11 text-base md:text-base"
                      max={today}
                      required
                      type="date"
                      {...field.field}
                      onChange={(event) => {
                        const day = event.target.value;
                        if (isPaymentDay(day, stockholmDate(Date.now()))) {
                          const picked = receiptYear(day);
                          if (lastYear.current !== null && lastYear.current !== picked) {
                            // A number typed for one year's series means nothing in another's.
                            form.setValue("receiptSequence", null);
                            form.clearErrors("receiptSequence");
                          }
                          lastYear.current = picked;
                        }
                        field.field.onChange(event);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="method"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.admin_booking_method()}</FormLabel>
                  <FormControl>
                    <NativeSelect
                      className="w-full [&_select]:h-11 [&_select]:text-base"
                      required
                      {...field.field}
                    >
                      <NativeSelectOption disabled value="">
                        {m.admin_booking_method_choose()}
                      </NativeSelectOption>
                      {PAYMENT_METHODS.map((method) => (
                        <NativeSelectOption key={method} value={method}>
                          {paymentMethodLabel(method)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="receiptSequence"
            render={(field) => (
              <FormItem className="mt-4">
                <FormLabel>{m.admin_booking_receipt_number()}</FormLabel>
                <InputGroup className="h-11 w-40">
                  {year === null ? null : (
                    <InputGroupAddon className="pr-0">
                      <InputGroupText className="font-mono text-base text-foreground">{`${year}-`}</InputGroupText>
                    </InputGroupAddon>
                  )}
                  <FormControl>
                    <InputGroupInput
                      autoComplete="off"
                      // Flush against the year, so it reads as one number.
                      className="pl-0! font-mono text-base md:text-base"
                      inputMode="numeric"
                      {...field.field}
                      disabled={year === null}
                      // As typed while she types; padded as issued (`074`) once she leaves it.
                      onBlur={() => {
                        field.field.onBlur();
                        if (field.field.value !== null && /^\d+$/.test(field.field.value)) {
                          field.field.onChange(
                            field.field.value.replace(/^0*/, "").padStart(3, "0"),
                          );
                        }
                      }}
                      value={
                        year === null
                          ? ""
                          : (field.field.value ?? String(suggested).padStart(3, "0"))
                      }
                    />
                  </FormControl>
                </InputGroup>
                {receiptNumber === null ? null : (
                  <p className="font-semibold" data-receipt-number="">
                    {m.admin_booking_receipt_number_full({ number: receiptNumber })}
                  </p>
                )}
                {year === null ? (
                  <>
                    <FormDescription className="text-base">
                      {m.admin_booking_receipt_number_wait()}
                    </FormDescription>
                    {/* Keeps the room of the hint that comes with the number, so nothing below moves. */}
                    <p aria-hidden className="invisible text-sm">
                      {m.admin_booking_receipt_number_hint()}
                    </p>
                  </>
                ) : (
                  <FormDescription>{m.admin_booking_receipt_number_hint()}</FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
          <SubmitButton className="mt-4 h-11 w-full sm:w-auto">
            {m.admin_booking_mark_paid_submit()}
          </SubmitButton>
          <p className="mt-3 text-sm text-muted-foreground">{m.admin_booking_mark_paid_hint()}</p>
          <div className="mt-3 empty:hidden">
            <ActionProblem control={form.control} />
          </div>
        </Form>
        {/* Outside the form above: the dialog's own form would submit it too, through the portal. */}
        <div className="mt-6 space-y-3" data-let-in-free="">
          <div className="flex items-center gap-3 text-sm text-muted-foreground" role="separator">
            <span className="h-px flex-1 bg-border" />
            {m.admin_booking_free_or()}
            <span className="h-px flex-1 bg-border" />
          </div>
          <p className="text-sm">{m.admin_booking_free_lead()}</p>
          <LetInFreeButton actions={props.actions} booking={props.booking} />
        </div>
      </div>
    </details>
  );
}

/**
 * "Släpp in gratis", after a question built like "Avboka"'s: she keeps her
 * place, gets an email that it's free, no receipt is made, and it can't be
 * undone (`bookings.letInFree`). The dialog stays open, saying why, if the
 * backend refuses.
 */
function LetInFreeButton(props: { actions: BookingActions; booking: ActedOnBooking }) {
  const form = useStandardForm({
    defaultValues: {},
    schema: z.object({}),
    // No fields: nothing typed to lose.
    unsaved: "lose",
  });
  const name = props.booking.participant.name;
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button className="h-11 w-full sm:w-auto" type="button" variant="outline" />}
      >
        {m.admin_booking_free()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.admin_booking_free_title({ name })}</AlertDialogTitle>
          <AlertDialogDescription>{m.admin_booking_free_description()}</AlertDialogDescription>
          <ul className="list-disc space-y-1 pl-5 text-left text-sm text-muted-foreground">
            <li>{m.admin_booking_free_keeps()}</li>
            <li>{m.admin_booking_free_email()}</li>
            <li>{m.admin_booking_free_no_receipt()}</li>
            <li>{m.admin_booking_free_final()}</li>
          </ul>
        </AlertDialogHeader>
        <Form
          confirm={null}
          form={form}
          handleSubmit={async () => {
            await props.actions.onLetInFree(props.booking.id).then(
              (answer) => {
                if (answer.already === "paid") {
                  toast.info(m.admin_booking_free_already_paid());
                  return;
                }
                toast.success(m.admin_booking_free_toast({ name }));
              },
              (error) => {
                form.setError("root", failure(error));
              },
            );
          }}
        >
          <div className="grid gap-4">
            <ActionProblem control={form.control} />
            <AlertDialogFooter>
              <AlertDialogCancel>{m.admin_booking_free_keep()}</AlertDialogCancel>
              <SubmitButton>{m.admin_booking_free_confirm()}</SubmitButton>
            </AlertDialogFooter>
          </div>
        </Form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * "Avboka", after a question: cancelling frees the booking's places and
 * emails nobody. The dialog stays open, saying why, if the backend refuses
 * (a booking that was paid in the meantime can't be cancelled).
 */
export function CancelBookingButton(props: { actions: BookingActions; booking: ActedOnBooking }) {
  const form = useStandardForm({
    defaultValues: {},
    schema: z.object({}),
    // No fields: nothing typed to lose.
    unsaved: "lose",
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button className="h-11" type="button" variant="outline" />}>
        {m.admin_booking_cancel()}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.admin_booking_cancel_title({ name: props.booking.participant.name })}
          </AlertDialogTitle>
          <AlertDialogDescription>{m.admin_booking_cancel_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <Form
          confirm={null}
          form={form}
          handleSubmit={async () => {
            await props.actions.onCancel(props.booking.id).catch((error) => {
              form.setError("root", failure(error));
            });
          }}
        >
          <div className="grid gap-4">
            <ActionProblem control={form.control} />
            <AlertDialogFooter>
              <AlertDialogCancel>{m.admin_booking_cancel_keep()}</AlertDialogCancel>
              <SubmitButton variant="destructive">{m.admin_booking_cancel_confirm()}</SubmitButton>
            </AlertDialogFooter>
          </div>
        </Form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
