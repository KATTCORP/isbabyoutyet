import type {
  ConfirmationEmailChange,
  ConfirmationEmailProblem,
} from "@strongbysofie/backend/src/bookings";
import type { ConfirmationPhase } from "@strongbysofie/backend/src/emailDeliveries";
import { Form, FormGuardScope, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { DialogContent } from "@workspace/ui-patterns/overlays";
import { Dialog, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog";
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
import { CheckIcon, ClockIcon, TriangleAlertIcon } from "lucide-react";
import type { RefObject } from "react";
import { z } from "zod";

import { normalizeEmail } from "@strongbysofie/backend/src/bookingRules";
import { ASIDE, BUTTON, HEADING, TEXT_LINK } from "@/components/site-ui";
import { TestAddressPicker } from "@/components/test-address-picker";
import { CONTACT_EMAIL } from "@/lib/site";
import type { FixEmailDialogControl } from "@/lib/use-fix-email-dialog";
import { m } from "@/paraglide/messages";

/** What the fix form says for each reason the address wasn't changed. */
const FIX_PROBLEMS = {
  EMAIL_INVALID: m.booking_fix_email_invalid,
  NOT_FOUND: m.booking_not_found_title,
  NOT_NEEDED: m.booking_fix_email_not_needed,
  TOO_MANY_ATTEMPTS: m.booking_fix_email_too_many,
} as const satisfies Record<ConfirmationEmailProblem, () => string>;

/**
 * Another address for a confirmation that didn't arrive
 * (`bookings.changeConfirmationEmail`); a problem with it shows on the field.
 */
function FixEmailForm(props: {
  /** The address that failed: filled in, as it is most often a typo. */
  failedEmail: string;
  /** Closes the dialog; the button stays pending until it is gone. */
  onChanged: () => Promise<void>;
  onChangeEmail: (email: string) => Promise<ConfirmationEmailChange>;
  testAddresses: boolean;
}) {
  const form = useStandardForm({
    defaultValues: { email: props.failedEmail },
    schema: z.object({
      email: z
        .string()
        .trim()
        .min(1, m.booking_fix_email_invalid())
        // It would only fail again.
        .refine(
          (email) => normalizeEmail(email) !== normalizeEmail(props.failedEmail),
          m.booking_fix_email_same(),
        ),
    }),
    unsaved: "prompt",
  });
  return (
    <Form
      confirm={null}
      form={form}
      handleSubmit={async (values) => {
        const answer = await props.onChangeEmail(values.email);
        if (answer.outcome === "rejected") {
          form.setError("email", { message: FIX_PROBLEMS[answer.problem](), type: "server" });
          return;
        }
        await props.onChanged();
      }}
    >
      <div className="grid gap-3">
        <FormField
          control={form.control}
          name="email"
          render={(field) => (
            <FormItem>
              <FormLabel>{m.booking_fix_email_label()}</FormLabel>
              <FormControl>
                <Input
                  autoComplete="email"
                  className="h-12 bg-field text-base md:text-base"
                  inputMode="email"
                  type="email"
                  {...field.field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <SubmitButton className={cn(BUTTON, "min-h-12 rounded-none px-3 whitespace-normal")}>
          {m.booking_fix_email_submit()}
        </SubmitButton>
        {props.testAddresses ? (
          <TestAddressPicker
            onPick={(address) => {
              form.clearErrors("email");
              form.setValue("email", address, { shouldDirty: true });
            }}
          />
        ) : null}
      </div>
    </Form>
  );
}

/**
 * The way out, on the words' own line. Its box is the text's, so the line is
 * no taller for it; `before:` gives a finger its 44 pixels.
 */
const FIX_LINK =
  "relative inline-block cursor-pointer font-semibold text-foreground before:absolute before:inset-x-0 before:-inset-y-3";

/**
 * The small dialog to send the confirmation to another address. It shows
 * what it was opened with until it is gone, whatever happens to the booking
 * meanwhile (`useFixEmailDialog`).
 */
export function FixEmailDialog(props: {
  dialog: FixEmailDialogControl;
  /** Where the focus goes back to, if it is still there. */
  fixButton: RefObject<HTMLButtonElement | null>;
  onChangeEmail: (email: string) => Promise<ConfirmationEmailChange>;
  /** Offer the test-address picker: local dev and previews only. */
  testAddresses: boolean;
}) {
  const failedEmail = props.dialog.openedFor;
  return (
    <Dialog {...props.dialog.rootProps}>
      {failedEmail === null ? null : (
        <DialogContent
          className="site-page surface-paper max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-none bg-background p-5 text-base text-foreground"
          closeLabel={m.close_label()}
          finalFocus={props.fixButton}
        >
          <DialogTitle className={cn(HEADING, "pr-8 text-[1.5rem]")}>
            {m.booking_fix_email_title()}
          </DialogTitle>
          <DialogDescription className="text-base text-foreground">
            {m.booking_fix_email_lead()}{" "}
            <strong className="block font-semibold wrap-anywhere">{failedEmail}</strong>
          </DialogDescription>
          <FormGuardScope guard={props.dialog.guard}>
            <FixEmailForm
              failedEmail={failedEmail}
              onChanged={props.dialog.close}
              onChangeEmail={props.onChangeEmail}
              testAddresses={props.testAddresses}
            />
          </FormGuardScope>
          <p className={ASIDE}>
            {m.booking_fix_email_or()}{" "}
            <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </DialogContent>
      )}
    </Dialog>
  );
}

/** Beside the address: the same box whatever is in it, so the address never wraps anew. */
const INDICATOR = "ml-2 inline-block size-4 align-[-0.125em]";

/** What the row says of the confirmation; not arrived isn't among them ({@link EmailFact}). */
const PHASE_WORDS = {
  // Resend having taken it is still on its way to whoever waits for it.
  accepted: m.booking_email_sending,
  delivered: m.booking_email_delivered,
  held: m.booking_email_held,
  retrying: m.booking_email_retrying,
  sending: m.booking_email_sending,
  sent: m.booking_email_sent,
} as const satisfies Record<Exclude<ConfirmationPhase, "undelivered" | "unknown">, () => string>;

/** The spinner, tick or sign beside the address; decorative, as the words say it. */
function Indicator(props: { phase: ConfirmationPhase }) {
  switch (props.phase) {
    case "sending":
    case "accepted":
    case "retrying":
      return (
        <Spinner
          aria-hidden="true"
          aria-label={undefined}
          className={cn(INDICATOR, "motion-reduce:animate-none")}
          role="presentation"
        />
      );
    case "delivered":
      return (
        <CheckIcon
          aria-hidden="true"
          className={cn(INDICATOR, "text-[#2f7a3f] theme-dark:text-[#7fce8f]")}
          strokeWidth={3}
        />
      );
    case "held":
      return <ClockIcon aria-hidden="true" className={INDICATOR} />;
    case "undelivered":
      return <TriangleAlertIcon aria-hidden="true" className={cn(INDICATOR, "text-destructive")} />;
    case "sent":
    case "unknown":
      return <span aria-hidden="true" className={INDICATOR} />;
  }
}

/**
 * The booking's email in its facts, live: the address with a small icon
 * beside it, and in a few words where its confirmation is. The row is as
 * tall in every phase, so nothing on the page ever moves: every phase's
 * words are always laid out, unseen, in the cell the current ones are in.
 * Keep them short. The words are read out as they change, except "Kom inte
 * fram": the toast is that alert.
 */
export function EmailFact(props: {
  /** Whether another address may be given (`BookingView.canChangeEmail`). */
  canChangeEmail: boolean;
  email: string;
  /** "Rätta adressen", for the toast to press. */
  fixButton: RefObject<HTMLButtonElement | null>;
  /** Opens the dialog to fix the address. */
  onFix: () => void;
  phase: ConfirmationPhase;
}) {
  const phase = props.phase;
  return (
    <>
      <dt>{m.booking_email_label()}</dt>
      <dd data-confirmation={phase}>
        <span className="font-semibold wrap-anywhere">{props.email}</span>
        <Indicator phase={phase} />
        <span className="grid text-muted-foreground *:col-start-1 *:row-start-1">
          {Object.entries(PHASE_WORDS).map(([key, words]) => (
            <span aria-hidden="true" className="invisible" key={key}>
              {words()}
            </span>
          ))}
          <span aria-hidden="true" className="invisible font-medium">
            {m.booking_email_undelivered()} ·{" "}
            <span className={FIX_LINK}>{m.booking_fix_email_action()}</span>
          </span>
          {/* Always there, so a screen reader hears its words change. */}
          <span aria-live="polite" role="status">
            {phase === "undelivered" || phase === "unknown" ? null : PHASE_WORDS[phase]()}
          </span>
          {phase === "undelivered" ? (
            <span className="font-medium text-destructive">
              {m.booking_email_undelivered()} ·{" "}
              {props.canChangeEmail ? (
                <button
                  aria-haspopup="dialog"
                  className={cn(FIX_LINK, TEXT_LINK)}
                  onClick={props.onFix}
                  ref={props.fixButton}
                  type="button"
                >
                  {m.booking_fix_email_action()}
                </button>
              ) : (
                <a className={cn(FIX_LINK, TEXT_LINK)} href={`mailto:${CONTACT_EMAIL}`}>
                  {m.booking_email_contact()}
                </a>
              )}
            </span>
          ) : null}
        </span>
      </dd>
    </>
  );
}
