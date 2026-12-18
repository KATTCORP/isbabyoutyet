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
  /**
   * Resend's `Idempotency-Key` (`<bookingId>:<kind>:<emailId>`): Resend answers a
   * repeated send with the same key (within 24 hours) as it did the first
   * time instead of sending again, so a retry after a timeout never sends
   * twice. `null` sends without one.
   */
  readonly idempotencyKey: string | null;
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
  /** The Resend component's id of it (`resendComponent.ts`); `null` when it wasn't tracked there. */
  readonly emailId: string | null;
  readonly resendId: string | null;
  readonly via: "log" | "resend";
};

export type EmailSender = {
  readonly kind: "log" | "resend";
  /**
   * Resolves once the message is logged, or accepted by Resend. Rejects when
   * it wasn't: {@link sendFailure} says why and whether to try again.
   */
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
      return { emailId: null, resendId: null, via: "log" };
    },
  };
}

function formatResendFrom(from: EmailAddress) {
  return `${from.name} <${from.address}>`;
}

/**
 * How long a send waits for Resend before giving up on it; a timed-out send
 * is tried again later with the same idempotency key.
 */
export const RESEND_TIMEOUT_MS = 15_000;

/**
 * Resend couldn't be reached, or didn't answer in time: worth trying again.
 * Its message names only the error's kind (`TimeoutError`): a thrown error
 * reaches Sentry through Convex's own integration, which redacts nothing.
 * `detail` has the rest, addresses cut out, for the log line.
 */
export class EmailUnreachableError extends Error {
  readonly detail: string | null;

  constructor(cause: unknown) {
    super(`Resend couldn't be reached (${cause instanceof Error ? cause.name : "unknown"})`);
    this.name = "EmailUnreachableError";
    this.detail =
      cause instanceof Error ? cause.message.replaceAll(ADDRESS_IN_TEXT, "<address>") : null;
  }
}

/** No `RESEND_API_KEY` on a deployment that sends: ours to fix, then it goes. */
export class EmailNotConfiguredError extends Error {
  constructor() {
    super("Resend is not configured (set RESEND_API_KEY on Vercel Preview/Production).");
    this.name = "EmailNotConfiguredError";
  }
}

export function createResendEmailSender(opts: ResendEmailSenderOptions): EmailSender {
  return {
    kind: "resend",
    async send(message) {
      const headers = new Headers({
        Authorization: `Bearer ${opts.apiKey}`,
        "Content-Type": "application/json",
      });
      if (message.idempotencyKey !== null) {
        headers.set("Idempotency-Key", message.idempotencyKey);
      }
      const response = await opts
        .fetchImpl(RESEND_EMAILS_URL, {
          body: JSON.stringify({
            from: formatResendFrom(message.from),
            html: message.html,
            subject: message.subject,
            text: message.text,
            to: [message.to],
          }),
          headers,
          method: "POST",
          signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
        })
        .catch((error: Error) => {
          throw new EmailUnreachableError(error);
        });

      if (!response.ok) {
        throw await resendRefusal(response);
      }
      return { emailId: null, resendId: await resendIdFrom(response), via: "resend" };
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

/** Longest part of Resend's error message kept for the logs. */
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
 * Resend refused a message. Its message is only the status and Resend's
 * error name, e.g. "Resend rejected the message (422): validation_error":
 * a thrown error reaches Sentry through Convex's own integration, which
 * redacts nothing, and Resend's text can repeat the address. `detail` has
 * that text (addresses cut out, at most 300 characters), for the log line
 * and the admin's to-do. And
 * `recipientRefused` says whether it was the recipient's address Resend
 * wouldn't take ({@link refusesRecipient}): a mistyped address, not a
 * problem with the sending.
 */
export class EmailRefusedError extends Error {
  readonly detail: string | null;
  /** Resend's error name (`validation_error`, `invalid_idempotent_request`, …), when it gave one. */
  readonly resendName: string | null;
  readonly recipientRefused: boolean;
  /** How long Resend asked us to wait (`Retry-After`, on a 429), in ms; `null` when it didn't say. */
  readonly retryAfterMs: number | null;
  readonly status: number;

  constructor(opts: {
    readonly reason: { readonly message: string; readonly name: string | null } | null;
    readonly retryAfterMs: number | null;
    readonly status: number;
  }) {
    const name = opts.reason?.name ?? null;
    super(`Resend rejected the message (${opts.status})${name === null ? "" : `: ${name}`}`);
    this.name = "EmailRefusedError";
    this.resendName = name;
    this.detail =
      opts.reason === null
        ? null
        : opts.reason.message.replaceAll(ADDRESS_IN_TEXT, "<address>").slice(0, MAX_REASON_LENGTH);
    this.recipientRefused =
      opts.reason !== null &&
      opts.reason.name === "validation_error" &&
      refusesRecipient({ message: opts.reason.message, status: opts.status });
    this.retryAfterMs = opts.retryAfterMs;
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
    retryAfterMs: retryAfterMs({ header: response.headers.get("Retry-After"), now: Date.now() }),
    status: response.status,
  });
}

/**
 * A `Retry-After` header in ms: whole seconds (`"2"`) or an HTTP date;
 * `null` when it is missing or neither. A date already past is 0.
 */
export function retryAfterMs(opts: { readonly header: string | null; readonly now: number }) {
  const header = opts.header?.trim() ?? "";
  if (/^\d+$/u.test(header)) {
    return Number(header) * 1000;
  }
  const at = Date.parse(header);
  return Number.isNaN(at) ? null : Math.max(0, at - opts.now);
}

/**
 * Why a send didn't go, and so what happens next (backend README, Emails):
 *
 * - `recipient`: Resend won't take the address (a typo). Not retried, and
 *   not an incident: the booking's page asks for another address.
 * - `transient`: a rate limit (429), Resend down (5xx), a timeout or the
 *   network. Retried with backoff.
 * - `config`: ours to fix outside the code: a bad API key (401), the domain
 *   not verified (403), no `RESEND_API_KEY`. Final, as the Convex Resend
 *   component treats them: not retried; an error-level log line and a to-do.
 * - `payload`: anything else Resend refused (another 4xx), or an email we
 *   couldn't even write. A bug of ours: not retried, the same.
 */
export type SendFailureKind = "config" | "payload" | "recipient" | "transient";

/** A failed send: what kind of failure, and why, with addresses cut out. */
export type SendFailure = {
  readonly kind: SendFailureKind;
  readonly reason: string;
  /** Resend's `Retry-After` in ms, when it gave one. */
  readonly retryAfterMs: number | null;
};

function refusalKind(error: EmailRefusedError): SendFailureKind {
  if (error.recipientRefused) {
    return "recipient";
  }
  if (error.status === 401 || error.status === 403) {
    return "config";
  }
  // 409 with `invalid_idempotent_request`: the same key with another payload, which no retry
  // under that key can send (a bug of ours). Any other 409: Resend still working on an earlier
  // request with the same key (`concurrent_idempotent_requests`), which passes.
  if (error.status === 409 && error.resendName === "invalid_idempotent_request") {
    return "payload";
  }
  if (error.status === 408 || error.status === 409 || error.status === 429 || error.status >= 500) {
    return "transient";
  }
  return "payload";
}

/** An error's message, and its detail when it has one: what the logs and the to-do say. */
function withDetail(error: EmailRefusedError | EmailUnreachableError) {
  return error.detail === null ? error.message : `${error.message}: ${error.detail}`;
}

/** What a send's error means for the email ({@link SendFailureKind}). */
export function sendFailure(error: Error): SendFailure {
  if (error instanceof EmailRefusedError) {
    return {
      kind: refusalKind(error),
      reason: withDetail(error),
      retryAfterMs: error.retryAfterMs,
    };
  }
  if (error instanceof EmailUnreachableError) {
    return { kind: "transient", reason: withDetail(error), retryAfterMs: null };
  }
  if (error instanceof EmailNotConfiguredError) {
    return { kind: "config", reason: error.message, retryAfterMs: null };
  }
  return {
    kind: "payload",
    reason: error.message.replaceAll(ADDRESS_IN_TEXT, "<address>"),
    retryAfterMs: null,
  };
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
        throw new EmailNotConfiguredError();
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
