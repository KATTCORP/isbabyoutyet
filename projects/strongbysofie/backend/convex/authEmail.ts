import { renderPasswordResetEmail } from "@strongbysofie/email";
import type { EmailEnvelope, RenderedEmail } from "@strongbysofie/email";
import type { Scheduler } from "convex/server";
import {
  EmailNotConfiguredError,
  LOCAL_FROM_PLACEHOLDER,
  createResendEmailSender,
  defaultEmailLog,
  resolveEmailIdentity,
  sendFailure,
  type EmailMessage,
  type EmailSender,
  type EmailSenderEnv,
  type SentEmail,
} from "./emailSender";
import { createFakeEmailSender } from "./fakeEmailSender";
import { env } from "./_generated/server";
import type { EmailTracker } from "./resendComponent";
import type { SupportedLocale } from "../src/i18n";

export type EmailDeliveryDeps = {
  readonly env: EmailSenderEnv;
  readonly fetchImpl: typeof fetch;
  readonly log: typeof defaultEmailLog;
  /** Where the fake sender schedules its webhook events; `null` for none. */
  readonly scheduler: Pick<Scheduler, "runAfter"> | null;
  /** When null, resolve from env (`resolveEmailSender`). */
  readonly sender: EmailSender | null;
};

export type ResolveEmailSenderOptions = Omit<EmailDeliveryDeps, "sender">;

/**
 * Who sends, by where the backend runs. **Only production talks to
 * Resend**, with `RESEND_API_KEY` (without it every send throws a clear
 * setup error). Every other deployment (Vercel previews, local backends,
 * tests) gets the fake sender (`fakeEmailSender.ts`): no key, no Resend.
 */
export function resolveEmailSender(opts: ResolveEmailSenderOptions): EmailSender {
  if (opts.env.VERCEL_ENV !== "production") {
    return createFakeEmailSender({ log: opts.log, scheduler: opts.scheduler });
  }
  const apiKey = opts.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      kind: "resend",
      async send() {
        throw new EmailNotConfiguredError();
      },
    };
  }
  return createResendEmailSender({ apiKey, fetchImpl: opts.fetchImpl });
}

/** A message, who it goes to, and how it is delivered. */
export type EmailDelivery = {
  /** Which try at it this is, from 1 (`EmailMessage.attempt`). */
  readonly attempt: number;
  readonly deps: EmailDeliveryDeps;
  /** Resend's idempotency key (`EmailMessage.idempotencyKey`); `null` for none. */
  readonly idempotencyKey: string | null;
  /** Renders the message for where it is sent from: the site's address and the subject's prefix. */
  readonly render: (envelope: EmailEnvelope) => Promise<RenderedEmail>;
  readonly to: string;
  /** Records a send through Resend in the Resend component (`componentTracker`); `null` doesn't. */
  readonly track: EmailTracker | null;
};

/**
 * Renders a message through `@strongbysofie/email` and hands it to the
 * resolved {@link EmailSender}: through Resend on production, the fake
 * sender everywhere else.
 */
export async function deliverEmail(delivery: EmailDelivery): Promise<SentEmail> {
  const deps = delivery.deps;
  const identity = resolveEmailIdentity(deps.env);
  const sender = deps.sender ?? resolveEmailSender(deps);
  const rendered = await delivery.render({
    siteUrl: emailSiteUrl(),
    subjectPrefix: identity.subjectPrefix,
  });
  const message: EmailMessage = {
    attempt: delivery.attempt,
    from: { address: identity.address, name: identity.name },
    html: rendered.html,
    idempotencyKey: delivery.idempotencyKey,
    subject: rendered.subject,
    text: rendered.text,
    to: delivery.to,
  };
  if (delivery.track === null) {
    return await sender.send(message);
  }
  return await delivery.track(message, async () => await sender.send(message));
}

/** The site the emails link to and take their logo and fonts from: the deployment's `SITE_URL`. */
export function emailSiteUrl() {
  return env.SITE_URL ?? "";
}

/**
 * Build the password-reset email and deliver it through the resolved
 * {@link EmailSender}. Production passes `deps: null`; tests inject env /
 * fetch / sender.
 */
export async function sendPasswordResetEmail(opts: {
  deps: EmailDeliveryDeps | null;
  locale: SupportedLocale;
  recipient: string;
  resetUrl: string;
}) {
  await deliverEmail({
    // Never tried again, so always the first.
    attempt: 1,
    deps: opts.deps ?? defaultEmailDeliveryDeps(null),
    idempotencyKey: null,
    render: async (envelope) =>
      await renderPasswordResetEmail({ ...envelope, locale: opts.locale, resetUrl: opts.resetUrl }),
    to: opts.recipient,
    track: null,
  }).catch((error: Error) => {
    // The thrown error (status and Resend's error name only) reaches Sentry unredacted;
    // Resend's own text, addresses cut out, goes to the log line.
    const failure = sendFailure(error);
    console.error("auth.reset_email_not_sent", { failure: failure.kind, reason: failure.reason });
    throw error;
  });
}

/**
 * Env-resolved delivery: Resend on production, the fake sender elsewhere,
 * which schedules its webhook events with `scheduler` (`null`: none, for
 * an email nothing follows).
 */
export function defaultEmailDeliveryDeps(
  scheduler: Pick<Scheduler, "runAfter"> | null,
): EmailDeliveryDeps {
  return {
    env: {
      EMAIL_FROM: env.EMAIL_FROM ?? LOCAL_FROM_PLACEHOLDER,
      RESEND_API_KEY: env.RESEND_API_KEY,
      VERCEL_ENV: env.VERCEL_ENV,
    },
    fetchImpl: fetch,
    log: defaultEmailLog,
    scheduler,
    sender: null,
  };
}
