import type {
  ConfirmationEmailChange,
  ConfirmationEmailProblem,
} from "@strongbysofie/backend/src/bookings";
import type { ConfirmationPhase } from "@strongbysofie/backend/src/emailDeliveries";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Spinner } from "@workspace/ui/components/spinner";
import { cn } from "@workspace/ui/lib/utils";
import { CheckIcon, TriangleAlertIcon } from "lucide-react";
import type { RefObject } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { ASIDE, BUTTON, HEADING } from "@/components/site-ui";
import { TestAddressPicker } from "@/components/test-address-picker";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";

/** What the fix form says for each reason the address wasn't changed. */
const FIX_PROBLEMS = {
  EMAIL_INVALID: m.booking_fix_email_invalid,
  NOT_FOUND: m.booking_not_found_title,
  NOT_NEEDED: m.booking_fix_email_not_needed,
  TOO_MANY_ATTEMPTS: m.booking_fix_email_too_many,
} as const satisfies Record<ConfirmationEmailProblem, () => string>;

/**
 * "Rätta e-postadressen": another address for a confirmation that didn't
 * arrive (`bookings.changeConfirmationEmail`). The page then follows the
 * new one live; a problem with it shows on the field.
 */
function FixEmailForm(props: {
  onChangeEmail: (email: string) => Promise<ConfirmationEmailChange>;
  testAddresses: boolean;
}) {
  const form = useStandardForm({
    defaultValues: { email: "" },
    schema: z.object({ email: z.string().trim().min(1, m.booking_fix_email_invalid()) }),
    unsaved: "lose",
  });
  return (
    <section aria-labelledby="booking-fix-email" className="mt-5" data-fix-email="">
      <h2 className={`${HEADING} text-[1.25rem]`} id="booking-fix-email">
        {m.booking_fix_email_title()}
      </h2>
      <Form
        confirm={null}
        form={form}
        handleSubmit={async (values) => {
          const answer = await props.onChangeEmail(values.email);
          if (answer.outcome === "rejected") {
            form.setError("email", { message: FIX_PROBLEMS[answer.problem](), type: "server" });
          }
        }}
      >
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <FormField
            control={form.control}
            name="email"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.booking_fix_email_label()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="email"
                    className="h-12 bg-background text-base md:text-base"
                    inputMode="email"
                    type="email"
                    {...field.field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <SubmitButton
            className={cn(BUTTON, "min-h-12 rounded-none px-3 whitespace-normal sm:px-6")}
          >
            {m.booking_fix_email_submit()}
          </SubmitButton>
        </div>
        {props.testAddresses ? (
          <div className="mt-3">
            <TestAddressPicker
              onPick={(address) => {
                form.clearErrors("email");
                form.setValue("email", address, { shouldDirty: true });
              }}
            />
          </div>
        ) : null}
      </Form>
      <p className={cn(ASIDE, "mt-3")}>
        {m.booking_fix_email_or()}{" "}
        <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
      </p>
    </section>
  );
}

/**
 * When the confirmation isn't simply on its way or delivered: keep the link
 * to this page, with a button that copies it. Otherwise the page's quiet
 * line at the bottom says the same.
 */
function SaveLink() {
  return (
    <section
      aria-labelledby="booking-save-link"
      className="mt-6 border-2 border-ink p-4"
      data-save-link=""
    >
      <h2 className={`${HEADING} text-[1.25rem]`} id="booking-save-link">
        {m.booking_save_link_title()}
      </h2>
      <p className="mt-2">{m.booking_save_link_note()}</p>
      <button
        className={cn(BUTTON, "mt-3 min-h-11")}
        onClick={() => {
          void navigator.clipboard.writeText(window.location.href).then(
            () => toast.success(m.booking_link_copied()),
            () => toast.error(m.booking_link_copy_failed()),
          );
        }}
        type="button"
      >
        {m.booking_copy_link()}
      </button>
    </section>
  );
}

/**
 * The confirmation didn't reach the address: first on the page, impossible
 * to miss, with the place still theirs and another address to give right
 * here ({@link FixEmailForm}). Only the words are the alert, so a screen
 * reader doesn't read the form out with them.
 */
export function ConfirmationFailed(props: {
  /** The box, for the toast's way to its email field (`useUndeliveredToast`). */
  boxRef: RefObject<HTMLDivElement | null>;
  /** Whether another address may be given (`BookingView.canChangeEmail`). */
  canChangeEmail: boolean;
  email: string;
  onChangeEmail: (email: string) => Promise<ConfirmationEmailChange>;
  /** Offer the test-address picker when fixing the address: local dev and previews only. */
  testAddresses: boolean;
}) {
  return (
    <div
      className="mt-6 border-[3px] border-destructive bg-destructive/10 p-4 sm:p-5"
      data-confirmation-failed=""
      ref={props.boxRef}
    >
      <div role="alert">
        <p className={`${HEADING} flex items-start gap-2.5 text-[1.6rem] text-destructive`}>
          <TriangleAlertIcon aria-hidden="true" className="size-[1.1em] shrink-0" />
          {m.booking_confirmation_failed_title()}
        </p>
        <p className="mt-3 font-medium wrap-anywhere">
          {m.booking_confirmation_failed({ email: props.email })}
        </p>
      </div>
      {props.canChangeEmail ? (
        <FixEmailForm onChangeEmail={props.onChangeEmail} testAddresses={props.testAddresses} />
      ) : (
        <p className="mt-3">{m.booking_confirmation_failed_contact({ email: CONTACT_EMAIL })}</p>
      )}
    </div>
  );
}

/**
 * The address, a spinner or a tick right beside it, and where its email is
 * in a few words. On its way and delivered take the same room (the other
 * one's words are laid out unseen in the same cell), so nothing on the page
 * moves when it arrives, however the line wraps.
 */
function EmailLine(props: {
  email: string;
  phase: Exclude<ConfirmationPhase, "held" | "undelivered" | "unknown">;
}) {
  const delivered = props.phase === "delivered";
  return (
    <p className="mt-4 wrap-anywhere">
      <span className="font-semibold">{props.email}</span>{" "}
      {props.phase === "sent" ? null : delivered ? (
        <CheckIcon
          aria-hidden="true"
          className="mx-1 inline-block size-4 align-[-0.125em]"
          strokeWidth={3}
        />
      ) : (
        // Decorative: the words beside it are the status.
        <Spinner
          aria-hidden="true"
          aria-label={undefined}
          className="mx-1 inline-block size-4 align-[-0.125em] motion-reduce:animate-none"
          role="presentation"
        />
      )}{" "}
      {props.phase === "retrying" ? (
        m.booking_email_retrying()
      ) : props.phase === "sent" ? (
        m.booking_email_sent()
      ) : (
        <span className="inline-grid">
          <span className="col-start-1 row-start-1">
            {delivered ? m.booking_email_delivered() : m.booking_email_sending()}
          </span>
          <span aria-hidden="true" className="invisible col-start-1 row-start-1">
            {delivered ? m.booking_email_sending() : m.booking_email_delivered()}
          </span>
        </span>
      )}
    </p>
  );
}

/**
 * Where an unpaid booking's confirmation is, live, on its page: the address
 * with a spinner or a tick beside it ({@link EmailLine}), or a notice that
 * we are holding it (our trouble or Resend's, never "fix your address").
 * Read out as it changes. Didn't arrive: nothing here,
 * {@link ConfirmationFailed} says it at the top.
 */
export function BookingConfirmation(props: { email: string; phase: ConfirmationPhase }) {
  if (props.phase === "unknown") {
    // A booking from before confirmations were followed: its email went long ago, say nothing.
    return null;
  }
  return (
    <div data-confirmation={props.phase}>
      {/* Always there, so a screen reader hears its words change. */}
      <div aria-live="polite" role="status">
        {props.phase === "undelivered" ? null : props.phase === "held" ? (
          <p className="mt-4 border-2 border-ink bg-blush px-4 py-[0.8rem] font-medium wrap-anywhere">
            {m.booking_confirmation_held({ email: props.email })}
          </p>
        ) : (
          <EmailLine email={props.email} phase={props.phase} />
        )}
      </div>
      {props.phase === "sending" ||
      props.phase === "accepted" ||
      props.phase === "delivered" ? null : (
        <SaveLink />
      )}
    </div>
  );
}
