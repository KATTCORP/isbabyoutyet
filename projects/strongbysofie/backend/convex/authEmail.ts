import { renderPasswordResetEmail } from "@strongbysofie/email";
import type { EmailEnvelope, RenderedEmail } from "@strongbysofie/email";
import {
  LOCAL_FROM_PLACEHOLDER,
  defaultEmailLog,
  resolveEmailIdentity,
  resolveEmailSender,
  type EmailSender,
  type EmailSenderEnv,
  type SentEmail,
} from "./emailSender";
import { env } from "./_generated/server";
import type { SupportedLocale } from "../src/i18n";

export type EmailDeliveryDeps = {
  readonly env: EmailSenderEnv;
  readonly fetchImpl: typeof fetch;
  readonly log: typeof defaultEmailLog;
  /** When null, resolve from env (log locally, Resend on Vercel). */
  readonly sender: EmailSender | null;
};

/** A message, who it goes to, and how it is delivered. */
export type EmailDelivery = {
  readonly deps: EmailDeliveryDeps;
  /** Renders the message for where it is sent from: the site's address and the subject's prefix. */
  readonly render: (envelope: EmailEnvelope) => Promise<RenderedEmail>;
  readonly to: string;
};

/**
 * Renders a message through `@strongbysofie/email` and hands it to the
 * resolved {@link EmailSender}: logged on local backends, and through Resend
 * on Vercel, where only production delivers to `to` (`deliveredMessage`).
 */
export async function deliverEmail(delivery: EmailDelivery): Promise<SentEmail> {
  const deps = delivery.deps;
  const identity = resolveEmailIdentity(deps.env);
  const sender =
    deps.sender ?? resolveEmailSender({ env: deps.env, fetchImpl: deps.fetchImpl, log: deps.log });
  const rendered = await delivery.render({
    siteUrl: emailSiteUrl(),
    subjectPrefix: identity.subjectPrefix,
  });
  return await sender.send({
    from: { address: identity.address, name: identity.name },
    html: rendered.html,
    subject: rendered.subject,
    text: rendered.text,
    to: delivery.to,
  });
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
    deps: opts.deps ?? defaultEmailDeliveryDeps(),
    render: async (envelope) =>
      await renderPasswordResetEmail({ ...envelope, locale: opts.locale, resetUrl: opts.resetUrl }),
    to: opts.recipient,
  });
}

/** Env-resolved delivery: logs on local backends, Resend on Vercel. */
export function defaultEmailDeliveryDeps(): EmailDeliveryDeps {
  return {
    env: {
      EMAIL_FROM: env.EMAIL_FROM ?? LOCAL_FROM_PLACEHOLDER,
      RESEND_API_KEY: env.RESEND_API_KEY,
      VERCEL_ENV: env.VERCEL_ENV,
    },
    fetchImpl: fetch,
    log: defaultEmailLog,
    sender: null,
  };
}
