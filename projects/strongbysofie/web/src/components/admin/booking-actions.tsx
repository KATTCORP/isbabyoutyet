import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import type { PaymentMethod } from "@strongbysofie/backend/src/bookings";
import { isIsoDate } from "@strongbysofie/backend/src/courseRules";
import {
  formatReceiptNumber,
  MAX_RECEIPT_SEQUENCE,
  receiptYear,
} from "@strongbysofie/backend/src/receipts";
import { Link } from "@tanstack/react-router";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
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
import { useFormState, useWatch } from "react-hook-form";
import type { Control, FieldValues } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { PAYMENT_METHODS, paymentMethodLabel } from "@/lib/admin-bookings";
import { bookingAdminErrorCode } from "@/lib/admin-errors";
import type { BookingAdminErrorCode } from "@/lib/admin-errors";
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

/** What Sofie can do with a booking, and the day it is in Stockholm (`YYYY-MM-DD`). */
export type BookingActions = {
  onCancel: (bookingId: Id<"bookings">) => Promise<void>;
  onMarkPaid: (args: MarkPaidArgs) => Promise<{ alreadyPaid: boolean; receiptNumber: string }>;
  /** Each year's receipt series (`bookings.receiptCounters`): its next number. */
  receiptCounters: ReadonlyArray<{ readonly next: number; readonly year: number }>;
  today: string;
};

/** The booking an action is about: enough to call the mutation and name it. */
type ActedOnBooking = { id: Id<"bookings">; participant: { name: string } };

const errorMessages = {
  BOOKING_CANCELLED: m.admin_booking_error_cancelled,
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

function markPaidSchema(today: string) {
  return z.object({
    method: z.enum(PAYMENT_METHODS),
    paidOn: z
      .string()
      .refine((value) => isIsoDate(value) && value <= today, m.admin_booking_error_paid_on()),
    receiptSequence: z
      .string()
      .transform((value) => Number(value.trim()))
      .refine(
        (value) => Number.isInteger(value) && value >= 1 && value <= MAX_RECEIPT_SEQUENCE,
        m.admin_booking_error_receipt_invalid(),
      ),
  });
}

/** The number `year`'s next receipt gets, as typed in the form: last + 1, or 1. */
function suggestedSequence(actions: BookingActions, year: number) {
  return String(actions.receiptCounters.find((counter) => counter.year === year)?.next ?? 1);
}

/**
 * "Markera som betald": the day the money arrived (today unless changed),
 * how it came, and the receipt's number: `<year>-` of that day, then the
 * series' next, which Sofie may change (she numbers receipts by hand too).
 * Saving issues the receipt and emails it, and says its number; the booking
 * then shows as paid by itself. A number a receipt already has is refused.
 */
export function MarkPaidForm(props: { actions: BookingActions; booking: ActedOnBooking }) {
  const form = useZodForm({
    defaultValues: {
      method: "bankgiro",
      paidOn: props.actions.today,
      receiptSequence: suggestedSequence(props.actions, receiptYear(props.actions.today)),
    },
    schema: markPaidSchema(props.actions.today),
  });
  const paidOn = useWatch({ control: form.control, name: "paidOn" });
  const year = isIsoDate(paidOn) ? receiptYear(paidOn) : receiptYear(props.actions.today);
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
                    sequence: values.receiptSequence,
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
          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <FormField
              control={form.control}
              name="paidOn"
              render={(field) => (
                <FormItem>
                  <FormLabel>{m.admin_booking_paid_on()}</FormLabel>
                  <FormControl>
                    <Input
                      className="h-11 text-base md:text-base"
                      max={props.actions.today}
                      type="date"
                      {...field.field}
                      onChange={(event) => {
                        field.field.onChange(event);
                        const next = event.target.value;
                        // A new year's series has its own next number, unless she typed one.
                        if (
                          isIsoDate(next) &&
                          receiptYear(next) !== year &&
                          !form.getFieldState("receiptSequence").isDirty
                        ) {
                          form.setValue(
                            "receiptSequence",
                            suggestedSequence(props.actions, receiptYear(next)),
                          );
                        }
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
                      {...field.field}
                    >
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
                <div className="flex flex-wrap items-center gap-3">
                  <InputGroup className="h-11 max-w-48">
                    <InputGroupAddon>
                      <InputGroupText className="font-mono text-base text-foreground">{`${year}-`}</InputGroupText>
                    </InputGroupAddon>
                    <FormControl>
                      <InputGroupInput
                        autoComplete="off"
                        className="font-mono text-base md:text-base"
                        inputMode="numeric"
                        {...field.field}
                      />
                    </FormControl>
                  </InputGroup>
                  <SubmitButton className="h-11">{m.admin_booking_mark_paid_submit()}</SubmitButton>
                </div>
                <FormDescription>{m.admin_booking_receipt_number_hint()}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="mt-3 text-sm text-muted-foreground">{m.admin_booking_mark_paid_hint()}</p>
          <div className="mt-3 empty:hidden">
            <ActionProblem control={form.control} />
          </div>
        </Form>
      </div>
    </details>
  );
}

/**
 * "Avboka", after a question: cancelling frees the booking's places and
 * emails nobody. The dialog stays open, saying why, if the backend refuses
 * (a booking that was paid in the meantime can't be cancelled).
 */
export function CancelBookingButton(props: { actions: BookingActions; booking: ActedOnBooking }) {
  const form = useZodForm({ defaultValues: {}, schema: z.object({}) });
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
