import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import type { ManualPaymentMethod } from "@strongbysofie/backend/src/bookings";
import { isIsoDate } from "@strongbysofie/backend/src/courseRules";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";
import { useFormState } from "react-hook-form";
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
  method: ManualPaymentMethod;
  /** `YYYY-MM-DD`: the day the money arrived. */
  paidOn: string;
};

/** What Sofie can do with a booking, and the day it is in Stockholm (`YYYY-MM-DD`). */
export type BookingActions = {
  onCancel: (bookingId: Id<"bookings">) => Promise<void>;
  onMarkPaid: (args: MarkPaidArgs) => Promise<{ alreadyPaid: boolean; receiptNumber: string }>;
  today: string;
};

/** The booking an action is about: enough to call the mutation and name it. */
type ActedOnBooking = { id: Id<"bookings">; participant: { name: string } };

const errorMessages = {
  BOOKING_CANCELLED: m.admin_booking_error_cancelled,
  BOOKING_NOT_FOUND: m.admin_booking_error_not_found,
  BOOKING_NOT_INVOICED: m.admin_booking_error_not_invoiced,
  BOOKING_PAID: m.admin_booking_error_paid,
  PAID_ON_INVALID: m.admin_booking_error_paid_on,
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
  });
}

/**
 * "Markera som betald": the day the money arrived (today unless changed)
 * and how it came. Saving issues the receipt and emails it, and says its
 * number; the booking then shows as paid by itself.
 */
export function MarkPaidForm(props: { actions: BookingActions; booking: ActedOnBooking }) {
  const form = useZodForm({
    defaultValues: { method: "bankgiro", paidOn: props.actions.today },
    schema: markPaidSchema(props.actions.today),
  });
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
                form.setError(problem.type === "PAID_ON_INVALID" ? "paidOn" : "root", problem);
              },
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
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
            <SubmitButton className="h-11">{m.admin_booking_mark_paid_submit()}</SubmitButton>
          </div>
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
