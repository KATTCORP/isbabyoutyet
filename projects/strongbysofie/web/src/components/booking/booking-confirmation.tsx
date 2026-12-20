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
import { toast } from "sonner";
import { z } from "zod";

import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { ASIDE, BUTTON, HEADING } from "@/components/site-ui";
import { TestAddressPicker } from "@/components/test-address-picker";
import { CONTACT_EMAIL } from "@/lib/site";
import { useHeldValue } from "@/lib/use-held-value";
import { m } from "@/paraglide/messages";

/** The least time a step's words stay before the next replaces them. */
const MIN_STEP_MS = 600;

/** The light lines of a long wait, in Sofie's voice: never an error, never mocking. */
const PLAYFUL_LINES: ReadonlyArray<() => string> = [
  m.book_wait_playful_1,
  m.book_wait_playful_2,
  m.book_wait_playful_3,
  m.book_wait_playful_4,
  m.book_wait_playful_5,
  m.book_wait_playful_6,
  m.book_wait_playful_7,
];

/**
 * The light lines in this booking's order: the first (it says it takes
 * longer than usual) first, the rest shuffled by the booking's reference,
 * so the server and the browser agree and no line comes twice.
 *
 * @internal Exported for tests.
 */
export function playfulOrder(seed: string): ReadonlyArray<number> {
  const rest = PLAYFUL_LINES.slice(1).map((_, index) => index + 1);
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  for (let index = rest.length - 1; index > 0; index -= 1) {
    hash = (hash * 1_103_515_245 + 12_345) >>> 0;
    const other = hash % (index + 1);
    [rest[index], rest[other]] = [rest[other] ?? index, rest[index] ?? other];
  }
  return [0, ...rest];
}

/** What the progress says, and how many of the bar's three segments are filled. */
type ConfirmationStep = { readonly filled: number; readonly text: string };

/** A confirmation still on its way. */
type Waiting = Extract<ConfirmationPhase, "accepted" | "retrying" | "sending">;

/**
 * What the progress says for a confirmation on its way, and how much of
 * the three-segment bar (booked, sent, arrived) is filled.
 *
 * @internal Exported for tests.
 */
export function confirmationStep(phase: Waiting, email: string): ConfirmationStep {
  switch (phase) {
    case "sending":
      return { filled: 1, text: m.book_wait_sending({ email }) };
    case "accepted":
      return { filled: 2, text: m.book_wait_delivering() };
    case "retrying":
      return { filled: 2, text: m.book_wait_retrying() };
  }
}

/**
 * While the confirmation is on its way: where it is (each step held at
 * least {@link MIN_STEP_MS}, read out as it changes), a bar that fills with
 * the steps, and, after about 8 seconds, light lines in turn (CSS: no
 * timers; `styles/app.css`, `.wait-line`), under the steady "Din plats är
 * reserverad". The page follows the booking live, so this simply gives
 * way once the confirmation is delivered, or didn't arrive.
 */
function ConfirmationProgress(props: { email: string; phase: Waiting; reference: string }) {
  const phase = useHeldValue(props.phase, MIN_STEP_MS);
  const step = confirmationStep(phase, props.email);
  const order = playfulOrder(props.reference);
  return (
    <div className="mt-6 grid gap-3" data-confirmation-progress={phase}>
      <div aria-hidden="true" className="flex gap-1.5">
        {[0, 1, 2].map((segment) => (
          <span
            className={cn(
              "h-1.5 flex-1 bg-ink/15 transition-colors duration-700 motion-reduce:transition-none",
              segment <= step.filled && "bg-ink",
            )}
            data-filled={segment <= step.filled ? "" : undefined}
            key={segment}
          />
        ))}
      </div>
      <p
        aria-live="polite"
        className="flex items-center gap-2 font-medium"
        data-confirmation-step=""
        role="status"
      >
        {/* Decorative: the words beside it are the status. */}
        <Spinner
          aria-hidden="true"
          aria-label={undefined}
          className="size-4 shrink-0 motion-reduce:animate-none"
          role="presentation"
        />
        <span
          className="animate-in duration-500 fade-in motion-reduce:animate-none"
          key={step.text}
        >
          {step.text}
        </span>
      </p>
      <p aria-hidden="true" className="wait-lines grid font-medium text-muted-foreground">
        {order.map((line, index) => (
          <span
            className={cn("wait-line", index === order.length - 1 && "wait-line-last")}
            key={line}
          >
            {PLAYFUL_LINES[line]?.()}
          </span>
        ))}
      </p>
      <p className="font-semibold">{m.book_wait_reserved()}</p>
    </div>
  );
}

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
  });
  return (
    <section aria-labelledby="booking-fix-email" className="mt-5" data-fix-email="">
      <h2 className={`${HEADING} text-[1.4rem]`} id="booking-fix-email">
        {m.booking_fix_email_title()}
      </h2>
      <Form
        confirm={null}
        form={form}
        guard={false}
        handleSubmit={async (values) => {
          const answer = await props.onChangeEmail(values.email);
          if (answer.outcome === "rejected") {
            form.setError("email", { message: FIX_PROBLEMS[answer.problem](), type: "server" });
          }
        }}
      >
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <FormField
            control={form.control}
            name="email"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.booking_fix_email_label()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="email"
                    className="h-12 text-base md:text-base"
                    inputMode="email"
                    type="email"
                    {...field.field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <SubmitButton className={cn(BUTTON, "min-h-12 rounded-none")}>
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
 * Until the confirmation is delivered, prominently: keep the link to this
 * page (a bounce may come after the person has left), with a button that
 * copies it. Once delivered, the page's quiet line says the same.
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
 * Where a booked booking's confirmation is, live, on its page: on its way
 * ({@link ConfirmationProgress}), sent with no word since ("Bekräftelsen
 * är skickad till …"), delivered ("Du är bokad! Bekräftelse skickad till
 * …"), or didn't arrive: then another address ({@link FixEmailForm}), or
 * Sofie's email. Until delivered, {@link SaveLink} too.
 */
export function BookingConfirmation(props: {
  /** Whether another address may be given (`BookingView.canChangeEmail`). */
  canChangeEmail: boolean;
  email: string;
  onChangeEmail: (email: string) => Promise<ConfirmationEmailChange>;
  phase: ConfirmationPhase;
  reference: string;
  /** Offer the test-address picker when fixing the address: local dev and previews only. */
  testAddresses: boolean;
}) {
  if (props.phase === "unknown") {
    // A booking from before confirmations were followed: its email went long ago, say nothing.
    return null;
  }
  if (props.phase === "delivered") {
    return (
      <p className="mt-4 font-semibold" data-confirmation="delivered">
        {m.booking_confirmation_delivered({ email: props.email })}
      </p>
    );
  }
  if (props.phase === "undelivered") {
    return (
      <div className="mt-4" data-confirmation="undelivered">
        <p className="font-semibold text-destructive" role="alert">
          {m.booking_confirmation_failed({ email: props.email })}
        </p>
        {props.canChangeEmail ? (
          <FixEmailForm onChangeEmail={props.onChangeEmail} testAddresses={props.testAddresses} />
        ) : null}
        <SaveLink />
      </div>
    );
  }
  if (props.phase === "held") {
    // Not sent for a reason that isn't the address: an admin sees to it. Never "fix your address".
    return (
      <div data-confirmation="held">
        <p className="mt-4 font-semibold">{m.booking_confirmation_held({ email: props.email })}</p>
        <SaveLink />
      </div>
    );
  }
  if (props.phase === "sent") {
    // Resend took it and no webhook said more: sent, as far as anyone knows. Not "bokad" yet.
    return (
      <div data-confirmation="sent">
        <p className="mt-4 font-semibold">{m.booking_confirmation_sent({ email: props.email })}</p>
        <SaveLink />
      </div>
    );
  }
  return (
    <div data-confirmation="waiting">
      <p className="mt-4">{m.booking_pending_body({ email: props.email })}</p>
      <ConfirmationProgress email={props.email} phase={props.phase} reference={props.reference} />
      <SaveLink />
    </div>
  );
}
