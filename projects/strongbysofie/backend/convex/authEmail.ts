import {
  LOCAL_FROM_PLACEHOLDER,
  defaultEmailLog,
  resolveEmailIdentity,
  resolveEmailSender,
  type EmailSender,
  type EmailSenderEnv,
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

/** A message ready to send: one subject, an HTML body and its plain-text twin. */
export type RenderedEmail = {
  readonly html: string;
  readonly subject: string;
  readonly text: string;
};

export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const PASSWORD_RESET_COPY = {
  en: {
    action: "Choose a new password",
    expiry: "The link works once and expires in 30 minutes.",
    greeting: "Hi!",
    ignore: "If you didn't ask for this, you can ignore this email. 💛",
    intro: "Someone asked to reset the password for your Strong by Sofie account.",
    subject: "Reset your Strong by Sofie password",
  },
  sv: {
    action: "Välj ett nytt lösenord",
    expiry: "Länken fungerar en gång och slutar gälla om 30 minuter.",
    greeting: "Hej!",
    ignore: "Om det inte var du som bad om det kan du strunta i det här mejlet. 💛",
    intro: "Någon har bett om att få återställa lösenordet till ditt konto på Strong by Sofie.",
    subject: "Återställ ditt lösenord till Strong by Sofie",
  },
} as const satisfies Record<SupportedLocale, Record<string, string>>;

/**
 * The password-reset email, in the user's language. Plain on purpose: one
 * link, no template package, until Strong by Sofie has more than one
 * transactional email.
 */
export function renderPasswordResetEmail(opts: {
  locale: SupportedLocale;
  resetUrl: string;
  subjectPrefix: string;
}): RenderedEmail {
  const copy = PASSWORD_RESET_COPY[opts.locale];
  const url = escapeHtml(opts.resetUrl);
  return {
    html: [
      `<p>${copy.greeting}</p>`,
      `<p>${copy.intro}</p>`,
      `<p><a href="${url}">${copy.action}</a></p>`,
      `<p>${copy.expiry} ${copy.ignore}</p>`,
    ].join("\n"),
    subject: `${opts.subjectPrefix}${copy.subject}`,
    text: [
      copy.greeting,
      "",
      copy.intro,
      "",
      `${copy.action}: ${opts.resetUrl}`,
      "",
      `${copy.expiry} ${copy.ignore}`,
    ].join("\n"),
  };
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
    locale: opts.locale,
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
