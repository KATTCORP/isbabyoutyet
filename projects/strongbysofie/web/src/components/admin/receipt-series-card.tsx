import { formatReceiptNumber, MAX_RECEIPT_SEQUENCE } from "@strongbysofie/backend/src/receipts";
import type { ReceiptSeries } from "@strongbysofie/backend/src/receipts";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@workspace/ui/components/input-group";
import { toast } from "sonner";
import { z } from "zod";

import { Form, SubmitButton, useZodForm } from "@/components/Form";
import { receiptSeriesRejection } from "@/lib/admin-errors";
import { m } from "@/paraglide/messages";

/** The number as typed: a whole number from 1 up, or `null`. */
function typedNumber(value: string) {
  const typed = value.trim() === "" ? Number.NaN : Number(value.trim());
  return Number.isInteger(typed) && typed >= 1 && typed <= MAX_RECEIPT_SEQUENCE ? typed : null;
}

/**
 * "Kvittonummer" at `/admin/settings`: which number this year's next
 * receipt gets, so the site's receipts carry on from the ones Sofie writes
 * herself. The year is fixed (`2026-`); she types the number (`74` makes
 * `2026-074`), starting from what is saved. A number at or below one the
 * site has already issued is refused here and by `settings.setNextReceiptNumber`,
 * which says so, so no two receipts ever share a number.
 */
export function ReceiptSeriesCard(props: {
  onSave: (next: number) => Promise<void>;
  series: ReceiptSeries;
}) {
  const { issuedUpTo, year } = props.series;
  const taken = (upTo: number) =>
    m.admin_receipt_series_taken({ number: formatReceiptNumber({ sequence: upTo, year }) });
  const form = useZodForm({
    defaultValues: { next: String(props.series.next) },
    schema: z.object({ next: z.string() }).transform((values, ctx): number => {
      const next = typedNumber(values.next);
      if (next === null || next <= issuedUpTo) {
        ctx.addIssue({
          code: "custom",
          message: next === null ? m.admin_receipt_series_invalid() : taken(issuedUpTo),
          path: ["next"],
        });
        return z.NEVER;
      }
      return next;
    }),
  });
  return (
    <section
      className="max-w-2xl space-y-4 rounded-lg border border-border p-4 sm:p-6"
      id="receipt-numbers"
    >
      <h2 className="font-display text-2xl uppercase">{m.admin_receipt_series_title()}</h2>
      <p className="text-muted-foreground">{m.admin_receipt_series_intro()}</p>
      <Form
        confirm={null}
        form={form}
        handleSubmit={async (next) => {
          await props.onSave(next).then(
            () => {
              toast.success(
                m.admin_receipt_series_saved({
                  number: formatReceiptNumber({ sequence: next, year }),
                }),
              );
            },
            (error) => {
              const rejection = receiptSeriesRejection(error);
              const message =
                rejection === null
                  ? m.admin_receipt_series_failed()
                  : rejection.code === "RECEIPT_NUMBER_TAKEN"
                    ? taken(rejection.issuedUpTo)
                    : m.admin_receipt_series_invalid();
              form.setError("next", { message, type: "server" }, { shouldFocus: true });
            },
          );
        }}
      >
        <FormField
          control={form.control}
          name="next"
          render={(field) => (
            <FormItem>
              <FormLabel>{m.admin_receipt_series_label()}</FormLabel>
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
                <SubmitButton className="h-11">{m.admin_receipt_series_save()}</SubmitButton>
              </div>
              <FormDescription>
                {m.admin_receipt_series_hint({
                  number: formatReceiptNumber({
                    sequence: typedNumber(field.field.value) ?? props.series.next,
                    year,
                  }),
                })}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </Form>
    </section>
  );
}
