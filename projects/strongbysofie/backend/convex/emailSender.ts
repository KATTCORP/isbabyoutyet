/**
 * Email delivery port + adapters.
 *
 * Better Auth (and future transactional mail) depend on {@link EmailSender}
 * rather than Resend or `console` directly. Local backends always log;
 * Vercel production/preview send through Resend when configured.
 */

import { z } from "zod";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

/** Local Convex / tests when `EMAIL_FROM` is unset. Vercel always sets it. */
export const LOCAL_FROM_PLACEHOLDER = "noreply@localhost";

export const PRODUCTION_FROM_NAME = "Strong by Sofie";
export const PREVIEW_FROM_NAME = "Strong by Sofie (Preview)";
export const PREVIEW_SUBJECT_PREFIX = "[Preview] ";

export type EmailAddress = {
  readonly address: string;
  readonly name: string;
};

export type EmailMessage = {
  readonly from: EmailAddress;
  readonly html: string;
  readonly subject: string;
  readonly text: string;
  readonly to: string;
};

/**
 * What happened to a message the sender took. `log`: a local backend
 * printed it and sent nothing. `resend`: Resend accepted it, under `id`
 * (the id its webhooks name the message by; `null` only if Resend's answer
 * had none).
 */
export type SentEmail = {
  readonly resendId: string | null;
  readonly via: "log" | "resend";
};

export type EmailSender = {
  readonly kind: "log" | "resend";
  /** Resolves once the message is logged, or accepted by Resend; rejects when Resend refuses it. */
  send(message: EmailMessage): Promise<SentEmail>;
};

export type EmailSenderEnv = {
  readonly EMAIL_FROM: string;
  readonly RESEND_API_KEY: string | undefined;
  readonly VERCEL_ENV: "production" | "preview" | undefined;
};

export type ResendEmailSenderOptions = {
  readonly apiKey: string;
  readonly fetchImpl: typeof fetch;
};

export type ResolveEmailSenderOptions = {
  readonly env: EmailSenderEnv;
  readonly fetchImpl: typeof fetch;
  readonly log: (message: string, details: EmailMessage) => void;
};

export function createLogEmailSender(
  log: (message: string, details: EmailMessage) => void,
): EmailSender {
  return {
    kind: "log",
    async send(message) {
      log("email.skipped_local_delivery", message);
      return { resendId: null, via: "log" };
    },
  };
}

function formatResendFrom(from: EmailAddress) {
  return `${from.name} <${from.address}>`;
}

export function createResendEmailSender(opts: ResendEmailSenderOptions): EmailSender {
  return {
    kind: "resend",
    async send(message) {
      const response = await opts.fetchImpl(RESEND_EMAILS_URL, {
        body: JSON.stringify({
          from: formatResendFrom(message.from),
          html: message.html,
          subject: message.subject,
          text: message.text,
          to: [message.to],
        }),
        headers: {
          Authorization: `Bearer ${opts.apiKey}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      });

      if (!response.ok) {
        throw await resendRefusal(response);
      }
      return { resendId: await resendIdFrom(response), via: "resend" };
    },
  };
}

/** Resend's answer to a send it accepted: https://resend.com/docs/api-reference/emails/send-email */
const resendSentBody = z.object({ id: z.string().min(1) });

/** The `id` of Resend's answer to a send (`{ "id": "…" }`), or `null` when it has none. */
async function resendIdFrom(response: Response) {
  const parsed = resendSentBody.safeParse(await response.json().catch(() => null));
  return parsed.success ? parsed.data.id : null;
}

/** Longest part of Resend's error message kept in the thrown error. */
const MAX_REASON_LENGTH = 300;

/** Resend's error body: https://resend.com/docs/api-reference/errors */
const resendErrorBody = z.object({ message: z.string(), name: z.string().optional() });

/**
 * Anything shaped like an email address in Resend's text, e.g. the account
 * owner's in "You can only send testing emails to your own email address
 * (…)": the reason goes to the logs and Sentry, which never get an address.
 */
const ADDRESS_IN_TEXT = /[^\s<>()[\]`'",;:]+@[^\s<>()[\]`'",;:]+/gu;

/**
 * Resend's word for a recipient it won't take: a `validation_error` (400 or
 * 422) about the `to` field, e.g. 422 "Invalid `to` field. The email address
 * needs to follow the `email@example.com` or `Name <email@example.com>`
 * format." Anything else (the domain not verified, 403; a rate limit or
 * quota, 429; Resend down, 5xx) is ours to fix.
 */
function refusesRecipient(opts: { readonly message: string; readonly status: number }) {
  return (
    (opts.status === 400 || opts.status === 422) &&
    /`to`|"to"|'to'|\bto field\b|\brecipients?\b/iu.test(opts.message)
  );
}

/**
 * Resend refused a message. Its message says why, e.g. "Resend rejected the
 * message (403): validation_error: The strongbysofie.se domain is not
 * verified." (addresses cut out, so it can be logged and reported), and
 * `recipientRefused` says whether it was the recipient's address Resend
 * wouldn't take ({@link refusesRecipient}): a mistyped address, not a
 * problem with the sending.
 */
export class EmailRefusedError extends Error {
  readonly recipientRefused: boolean;
  readonly status: number;

  constructor(opts: {
    readonly reason: { readonly message: string; readonly name: string | null } | null;
    readonly status: number;
  }) {
    const reason =
      opts.reason === null
        ? null
        : `${opts.reason.name === null ? "" : `${opts.reason.name}: `}${opts.reason.message}`
            .replaceAll(ADDRESS_IN_TEXT, "<address>")
            .slice(0, MAX_REASON_LENGTH);
    super(`Resend rejected the message (${opts.status})${reason === null ? "" : `: ${reason}`}`);
    this.name = "EmailRefusedError";
    this.recipientRefused =
      opts.reason !== null &&
      opts.reason.name === "validation_error" &&
      refusesRecipient({ message: opts.reason.message, status: opts.status });
    this.status = opts.status;
  }
}

/**
 * The error for a send Resend refused, with its reason from the error body
 * when it is Resend's JSON error, so the cause shows in the Convex logs and
 * Sentry without opening Resend.
 */
async function resendRefusal(response: Response) {
  const parsed = resendErrorBody.safeParse(await response.json().catch(() => null));
  return new EmailRefusedError({
    reason: parsed.success
      ? { message: parsed.data.message, name: parsed.data.name ?? null }
      : null,
    status: response.status,
  });
}

export function resolveEmailIdentity(env: EmailSenderEnv): EmailAddress & {
  readonly subjectPrefix: string;
} {
  if (env.VERCEL_ENV === "preview") {
    return {
      address: env.EMAIL_FROM,
      name: PREVIEW_FROM_NAME,
      subjectPrefix: PREVIEW_SUBJECT_PREFIX,
    };
  }

  return {
    address: env.EMAIL_FROM,
    name: PRODUCTION_FROM_NAME,
    subjectPrefix: "",
  };
}

/**
 * Where previews deliver every message: Resend's test inbox, which accepts
 * and discards. The message still shows in Resend's log, nothing reaches a
 * stranger, and nothing bounces off the sending domain.
 */
export const PREVIEW_TEST_INBOX = "delivered@resend.dev";

/**
 * Resend's test addresses (`delivered@`, `bounced@`, `complained@`,
 * `suppressed@resend.dev`, with any `+label`): they reach nobody, and each
 * makes Resend report what its name says, so a preview can try a bounce.
 */
const RESEND_TEST_ADDRESS = /^[a-z]+(\+[^@\s]*)?@resend\.dev$/u;

/**
 * The message as it actually goes out. **Only production delivers to the
 * recipient.** On a preview it goes to {@link PREVIEW_TEST_INBOX} instead,
 * whoever it was for (a participant, an admin, a password reset), and says
 * who that was in its subject and first line, so a tester can tell. One
 * already for a Resend test address (`bounced@resend.dev`, …) keeps it.
 */
export function deliveredMessage(
  message: EmailMessage,
  vercelEnv: EmailSenderEnv["VERCEL_ENV"],
): EmailMessage {
  if (vercelEnv !== "preview" || RESEND_TEST_ADDRESS.test(message.to)) {
    return message;
  }
  const intended = `To: ${message.to}`;
  return {
    ...message,
    html: `<p>${escapeForHtml(intended)}</p>\n${message.html}`,
    subject: `${message.subject} [${intended}]`,
    text: `${intended}\n\n${message.text}`,
    to: PREVIEW_TEST_INBOX,
  };
}

function escapeForHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/**
 * Who sends, by where the backend runs. Local backends always log and send
 * nothing. Production and previews send through Resend when
 * `RESEND_API_KEY` is present (otherwise the sender throws a clear setup
 * error when `send` is called), each message as {@link deliveredMessage}
 * makes it: to the recipient on production, to the test inbox on a preview.
 */
export function resolveEmailSender(opts: ResolveEmailSenderOptions): EmailSender {
  const vercelEnv = opts.env.VERCEL_ENV;
  if (vercelEnv !== "production" && vercelEnv !== "preview") {
    return createLogEmailSender(opts.log);
  }

  const apiKey = opts.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      kind: "resend",
      async send() {
        throw new Error(
          "Resend is not configured (set RESEND_API_KEY on Vercel Preview/Production).",
        );
      },
    };
  }

  const resend = createResendEmailSender({ apiKey, fetchImpl: opts.fetchImpl });
  return {
    kind: "resend",
    async send(message) {
      return await resend.send(deliveredMessage(message, vercelEnv));
    },
  };
}

const HTTP_URL_IN_TEXT = /https?:\/\/[^\s<>"']+/g;

/**
 * Pulls http(s) callback URLs out of plaintext so local backends can log
 * them on their own lines (terminals treat a lone URL as clickable).
 */
export function callbackUrlsFromEmailText(text: string) {
  const found = text.match(HTTP_URL_IN_TEXT);
  if (found === null) {
    return [];
  }
  return found.map((url) => url.replace(/[),.;]+$/u, ""));
}

export function defaultEmailLog(message: string, details: EmailMessage) {
  console.log(message, {
    from: details.from,
    subject: details.subject,
    text: details.text,
    to: details.to,
  });
  for (const url of callbackUrlsFromEmailText(details.text)) {
    console.log(url);
  }
}
