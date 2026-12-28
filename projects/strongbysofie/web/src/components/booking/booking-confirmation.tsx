import type {
  ConfirmationEmailChange,
  ConfirmationEmailProblem,
} from "@strongbysofie/backend/src/bookings";
import type { ConfirmationPhase } from "@strongbysofie/backend/src/emailDeliveries";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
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
import type { ReactNode } from "react";
import { z } from "zod";

import { normalizeEmail } from "@strongbysofie/backend/src/bookingRules";
import { ASIDE, BUTTON, HEADING, TEXT_LINK } from "@/components/site-ui";
import { TestAddressPicker } from "@/components/test-address-picker";
import { CONTACT_EMAIL } from "@/lib/site";
import type { FixEmail } from "@/lib/use-fix-email";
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
  onChanged: () => void;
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
    unsaved: "lose",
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
        props.onChanged();
        // Still pending while the dialog fades out with it, so its button doesn't flicker.
        await new Promise<never>(() => {});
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

/** The small dialog to send the confirmation to another address (`useFixEmail`). */
export function FixEmailDialog(props: {
  fixEmail: FixEmail;
  onChangeEmail: (email: string) => Promise<ConfirmationEmailChange>;
  /** Offer the test-address picker: local dev and previews only. */
  testAddresses: boolean;
}) {
  const { close, email, isOpen, onClosed } = props.fixEmail;
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          onClosed();
        }
      }}
      open={isOpen}
    >
      {email === null ? null : (
        <DialogContent
          className="site-page surface-paper max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-none bg-background p-5 text-base text-foreground"
          closeLabel={m.close_label()}
        >
          <DialogTitle className={cn(HEADING, "pr-8 text-[1.5rem]")}>
            {m.booking_fix_email_title()}
          </DialogTitle>
          <DialogDescription className="text-base text-foreground">
            {m.booking_fix_email_lead()}{" "}
            <strong className="block font-semibold wrap-anywhere">{email}</strong>
          </DialogDescription>
          <FixEmailForm
            failedEmail={email}
            onChanged={close}
            onChangeEmail={props.onChangeEmail}
            testAddresses={props.testAddresses}
          />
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

/** Beside the address, and as big whatever it is, so the address never wraps anew. */
const INDICATOR = "ml-2 inline-block size-4 align-[-0.125em]";

/** What the row shows for a phase: the icon beside the address, and the words under it. */
type PhaseLook = { readonly icon: ReactNode; readonly words: string };

function phaseLook(phase: ConfirmationPhase): PhaseLook {
  const spinner = (
    <Spinner
      aria-hidden="true"
      aria-label={undefined}
      className={cn(INDICATOR, "motion-reduce:animate-none")}
      role="presentation"
    />
  );
  switch (phase) {
    // Resend having taken it is still on its way to whoever waits for it.
    case "sending":
    case "accepted":
      return { icon: spinner, words: m.booking_email_sending() };
    case "retrying":
      return { icon: spinner, words: m.booking_email_retrying() };
    case "delivered":
      return {
        icon: (
          <CheckIcon
            aria-hidden="true"
            className={cn(INDICATOR, "text-[#2f7a3f] theme-dark:text-[#7fce8f]")}
            strokeWidth={3}
          />
        ),
        words: m.booking_email_delivered(),
      };
    case "held":
      return {
        icon: <ClockIcon aria-hidden="true" className={INDICATOR} />,
        words: m.booking_email_held(),
      };
    case "undelivered":
      return {
        icon: (
          <TriangleAlertIcon aria-hidden="true" className={cn(INDICATOR, "text-destructive")} />
        ),
        words: m.booking_email_undelivered(),
      };
    case "sent":
      return {
        icon: <span aria-hidden="true" className={INDICATOR} />,
        words: m.booking_email_sent(),
      };
    // A booking from before confirmations were followed.
    case "unknown":
      return { icon: <span aria-hidden="true" className={INDICATOR} />, words: "" };
    default: {
      const _exhaustive: never = phase;
      return _exhaustive;
    }
  }
}

/**
 * The booking's email in its facts, live: the address with an icon beside
 * it, and in a few words where its confirmation is. Nothing on the page
 * moves as it changes: the icon's box is always there, and so is the words'
 * line. Keep them to one line at 320 px.
 */
export function EmailFact(props: { email: string; onFix: () => void; phase: ConfirmationPhase }) {
  const { icon, words } = phaseLook(props.phase);
  const undelivered = props.phase === "undelivered";
  return (
    <>
      <dt>{m.booking_email_label()}</dt>
      <dd data-confirmation={props.phase}>
        <span className="font-semibold wrap-anywhere">{props.email}</span>
        {icon}
        <span className="block min-h-[1lh] text-muted-foreground">
          {/* Not arrived is the toast's to read out. */}
          <span
            aria-live={undelivered ? "off" : "polite"}
            className={cn(undelivered && "text-destructive")}
            role="status"
          >
            {words}
          </span>
          {undelivered ? (
            <>
              {" · "}
              <button
                aria-haspopup="dialog"
                // `before:` gives a finger its 44 pixels without a taller line.
                className={cn(
                  TEXT_LINK,
                  "relative cursor-pointer font-semibold text-foreground before:absolute before:inset-x-0 before:-inset-y-3",
                )}
                onClick={props.onFix}
                type="button"
              >
                {m.booking_fix_email_action()}
              </button>
            </>
          ) : null}
        </span>
      </dd>
    </>
  );
}
