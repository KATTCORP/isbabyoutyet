/**
 * Personal data and sign-in secrets that no app sends to Sentry, whatever
 * it logs or throws. Each app adds its own secrets (Strong by Sofie's
 * booking tokens, say) on top.
 *
 * Every pattern here only ever matches inside a string, so it can run over
 * JSON text (an event or a log as `redactEvents` and `beforeSendLog` see
 * it) and leave valid JSON: no pattern matches a bare JSON number.
 */

/**
 * An email address. Not one right after `//` (the key in a Sentry DSN,
 * `https://<key>@o1.ingest.sentry.io/1`, is not a person's address).
 */
const EMAIL = /(?<![\w.%+-])(?<!\/\/)[\w.%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

/**
 * A Swedish personal identity number (personnummer, or samordningsnummer
 * with 60 added to the day): `YYMMDD-NNNN`, `YYMMDD+NNNN` (100 or older),
 * `YYYYMMDD-NNNN`, or `YYYYMMDDNNNN`. Ten digits without a dash are left
 * alone: they look like a Unix time in seconds. Twelve digits right after
 * `:`, `,` or `[` are left alone too: in JSON text that is a bare number.
 */
const PERSONAL_IDENTITY_NUMBER =
  /\b(?:(?:19|20)\d{6}[-+]\d{4}|(?<![:,[])(?:19|20)\d{10}|\d{6}[-+]\d{4})\b/g;

/** Month 01–12, day 01–31 or 61–91 (samordningsnummer). */
function isPersonalIdentityNumber(match: string) {
  const digits = match.replaceAll(/[-+]/g, "");
  const date = digits.length === 12 ? digits.slice(2, 8) : digits.slice(0, 6);
  const month = Number(date.slice(2, 4));
  const day = Number(date.slice(4, 6));
  const dayOfMonth = day > 60 ? day - 60 : day;
  return month >= 1 && month <= 12 && dayOfMonth >= 1 && dayOfMonth <= 31;
}

/**
 * A one-time key in a link: a password reset or email verification
 * (`?token=…`, Better Auth's `/reset-password/<token>`), or an OAuth `code`.
 */
const TOKEN_IN_QUERY = /([?&](?:token|code)=)[^&#\s"'\\]+/g;
const RESET_TOKEN_IN_PATH = /(\/reset-password\/)[A-Za-z0-9_-]+/g;

/**
 * A Web Push subscription's endpoint: its path is the browser's own address
 * at the push service (Google, Mozilla, Apple, Microsoft), so only the
 * service is kept.
 */
const PUSH_ENDPOINT =
  /(https:\/\/(?:fcm\.googleapis\.com|android\.googleapis\.com|[\w.-]*push\.services\.mozilla\.com|web\.push\.apple\.com|[\w.-]+\.notify\.windows\.com))\/[^\s"'\\]+/g;

/**
 * Cuts email addresses, Swedish personal identity numbers, Web Push
 * endpoints and the one-time keys in password-reset and verification links
 * out of `text`.
 */
export function redactPersonalData(text: string) {
  return text
    .replaceAll(PUSH_ENDPOINT, "$1/[endpoint]")
    .replaceAll(EMAIL, "[email]")
    .replaceAll(PERSONAL_IDENTITY_NUMBER, (match) =>
      isPersonalIdentityNumber(match) ? "[personnummer]" : match,
    )
    .replaceAll(TOKEN_IN_QUERY, "$1[token]")
    .replaceAll(RESET_TOKEN_IN_PATH, "$1[token]");
}
