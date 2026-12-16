import {
  LOCAL_FROM_PLACEHOLDER,
  defaultEmailLog,
  resolveEmailIdentity,
  resolveEmailSender,
  type EmailSender,
  type EmailSenderEnv,
} from "./emailSender";
import { env } from "./_generated/server";

export type EmailDeliveryDeps = {
  readonly env: EmailSenderEnv;
  readonly fetchImpl: typeof fetch;
  readonly log: typeof defaultEmailLog;
  /** When null, resolve from env (log locally, Resend on Vercel). */
  readonly sender: EmailSender | null;
};

/** A message ready to send: one subject, an HTML body and its plain-text twin. */
export type RenderedEmail = {
  readonly html: string;
  readonly subject: string;
  readonly text: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * The password-reset email. Plain on purpose: one link, no template package,
 * until Marvetta has more than one transactional email.
 */
export function renderPasswordResetEmail(opts: {
  resetUrl: string;
  subjectPrefix: string;
}): RenderedEmail {
  const intro = "Someone asked to reset the password for your Marvetta account.";
  const action = "Choose a new password";
  const expiry = "The link works once and expires in 30 minutes.";
  const ignore = "If you didn't ask for this, you can ignore this email.";
  const url = escapeHtml(opts.resetUrl);
  return {
    html: [
      `<p>${intro}</p>`,
      `<p><a href="${url}">${action}</a></p>`,
      `<p>${expiry} ${ignore}</p>`,
    ].join("\n"),
    subject: `${opts.subjectPrefix}Reset your Marvetta password`,
    text: [intro, "", `${action}: ${opts.resetUrl}`, "", `${expiry} ${ignore}`].join("\n"),
  };
}

/**
 * Build the password-reset email and deliver it through the resolved
 * {@link EmailSender}. Production passes `deps: null`; tests inject env /
 * fetch / sender.
 */
export async function sendPasswordResetEmail(opts: {
  deps: EmailDeliveryDeps | null;
  recipient: string;
  resetUrl: string;
}) {
  const deps = opts.deps ?? defaultEmailDeliveryDeps();
  const identity = resolveEmailIdentity(deps.env);
  const sender =
    deps.sender ??
    resolveEmailSender({
      env: deps.env,
      fetchImpl: deps.fetchImpl,
      log: deps.log,
    });
  const rendered = renderPasswordResetEmail({
    resetUrl: opts.resetUrl,
    subjectPrefix: identity.subjectPrefix,
  });

  await sender.send({
    from: {
      address: identity.address,
      name: identity.name,
    },
    html: rendered.html,
    subject: rendered.subject,
    text: rendered.text,
    to: opts.recipient,
  });
}

function defaultEmailDeliveryDeps(): EmailDeliveryDeps {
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
