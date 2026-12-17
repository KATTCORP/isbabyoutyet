/**
 * Personal data and secrets that no app sends to Sentry, whatever it logs
 * or throws. Each app adds its own secrets (Strong by Sofie's booking
 * tokens, say) on top.
 *
 * These patterns run over one string at a time (`redactEvents` and
 * `beforeSendLog` walk an event and redact each string in it), never over
 * serialized JSON, so a replacement can't break the event.
 *
 * Text often comes from `object-inspect` (Convex's `console`), where a
 * newline in a string is written `\n`: a match may start right after such a
 * literal `\n`, `\r` or `\t` as if it were a space.
 */

/** Before a match: not inside a word or number, unless right after a literal `\n`, `\r` or `\t`. */
const START = String.raw`(?:(?<=\\[nrt])|(?<![\p{L}\p{N}\\]))`;
/** After a match: not inside a word or number. */
const END = String.raw`(?![\p{L}\p{N}])`;

/**
 * An email address, international ones too (`åsa@bröd.se`), and one
 * URL-encoded in a link (`anna%40x.se`). Not one right after `//`: the key
 * in a Sentry DSN, `https://<key>@o1.ingest.sentry.io/1`, is not a
 * person's address.
 */
const EMAIL = new RegExp(
  String.raw`(?:(?<=\\[nrt])|(?<![\p{L}\p{N}._%+\\-]))(?<!\/\/)[\p{L}\p{N}._%+-]+(?:@|%40)[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}${END}`,
  "giu",
);

/**
 * A Swedish personal identity number (personnummer, or samordningsnummer
 * with 60 added to the day): ten digits (`YYMMDD`, then four) or twelve
 * (`YYYYMMDD`, then four), with `-`, `+` (100 or older), a space or nothing
 * between. {@link isPersonalIdentityNumber} decides whether a match is one.
 */
const PERSONAL_IDENTITY_NUMBER = new RegExp(
  String.raw`${START}(?:1[89]|20)?\d{6}[-+ ]?\d{4}${END}`,
  "gu",
);

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/**
 * Whether `year`, `month`, `day` is a date, `day` plus 60 in a
 * samordningsnummer. `year` `null`: a two-digit year, which may be a leap
 * year in some century.
 */
function isBirthDate(date: { day: number; month: number; year: number | null }) {
  const day = date.day > 60 ? date.day - 60 : date.day;
  const daysInMonth = DAYS_IN_MONTH[date.month - 1];
  if (daysInMonth === undefined || day < 1 || day > daysInMonth) {
    return false;
  }
  return date.month !== 2 || day < 29 || date.year === null || isLeapYear(date.year);
}

/** The Luhn check digit every personnummer ends with, over its last ten digits. */
function passesLuhn(tenDigits: string) {
  let sum = 0;
  for (const [index, char] of [...tenDigits].entries()) {
    const product = Number(char) * (index % 2 === 0 ? 2 : 1);
    sum += product > 9 ? product - 9 : product;
  }
  return sum % 10 === 0;
}

/**
 * A real date of birth, and, unless written the way only a personnummer
 * is (`-` or `+` before the last four), a valid check digit too: that is
 * what tells `198507099805` from an order number or a phone number.
 */
function isPersonalIdentityNumber(match: string) {
  const digits = match.replaceAll(/\D/g, "");
  const tenDigits = digits.slice(-10);
  const isBirthDay = isBirthDate({
    day: Number(tenDigits.slice(4, 6)),
    month: Number(tenDigits.slice(2, 4)),
    year: digits.length === 12 ? Number(digits.slice(0, 4)) : null,
  });
  if (!isBirthDay) {
    return false;
  }
  return /[-+]/.test(match) || passesLuhn(tenDigits);
}

/**
 * A one-time key in a link: a password reset or email verification
 * (`?token=…`, Better Auth's `/reset-password/<token>`), or an OAuth `code`,
 * also inside a URL-encoded link (`%3Ftoken%3D…`, `%2Freset-password%2F…`).
 */
const TOKEN_IN_QUERY = /((?:[?&]|%3F|%26)(?:token|code)(?:=|%3D))[^&#\s"'\\]+/gi;
const RESET_TOKEN_IN_PATH = /((?:\/|%2F)reset-password(?:\/|%2F))[\w-]+/gi;

/**
 * A Web Push subscription's endpoint: its path is the browser's own address
 * at the push service (Google, Mozilla, Apple, Microsoft), so only the
 * service is kept.
 */
const PUSH_ENDPOINT =
  /(https:\/\/(?:fcm\.googleapis\.com|android\.googleapis\.com|[\w.-]*push\.services\.mozilla\.com|web\.push\.apple\.com|[\w.-]+\.notify\.windows\.com))\/[^\s"'\\]+/g;

/**
 * Secrets of a recognisable shape, should one ever end up in an error or a
 * log: a Resend API key (`re_…`, with a digit in it, so not `re_render`), a
 * webhook signing secret (`whsec_…`), a JWT (Convex and Better Auth
 * sessions), the token after `Bearer`, and the value given to a variable
 * named like a secret (`VAPID_PRIVATE_KEY=…`, `BETTER_AUTH_SECRET: '…'`):
 * VAPID keys and Better Auth secrets have no shape of their own.
 */
const RESEND_API_KEY = /\bre_(?=\w*\d)\w{16,}/g;
const WEBHOOK_SECRET = /\bwhsec_[\w+/=]{8,}/g;
const JWT = /\beyJ[\w-]{4,}\.eyJ[\w-]{4,}\.[\w-]+/g;
const BEARER_TOKEN = /\bBearer\s+[\w.~+/[\]-]{8,}=*/g;
const SECRET_VARIABLE =
  /\b([A-Z][A-Z0-9_]*(?:SECRET|PRIVATE_KEY|API_KEY|TOKEN|PASSWORD)[A-Z0-9_]*\s*[=:]\s*["']?)[^\s"',;}]+/g;

/**
 * Cuts email addresses, Swedish personal identity numbers, Web Push
 * endpoints, the one-time keys in password-reset and verification links
 * and secrets of a known shape out of `text`.
 */
export function redactPersonalData(text: string) {
  return text
    .replaceAll(PUSH_ENDPOINT, "$1/[endpoint]")
    .replaceAll(JWT, "[jwt]")
    .replaceAll(BEARER_TOKEN, "Bearer [token]")
    .replaceAll(RESEND_API_KEY, "re_[secret]")
    .replaceAll(WEBHOOK_SECRET, "whsec_[secret]")
    .replaceAll(SECRET_VARIABLE, "$1[secret]")
    .replaceAll(TOKEN_IN_QUERY, "$1[token]")
    .replaceAll(RESET_TOKEN_IN_PATH, "$1[token]")
    .replaceAll(EMAIL, "[email]")
    .replaceAll(PERSONAL_IDENTITY_NUMBER, (match) =>
      isPersonalIdentityNumber(match) ? "[personnummer]" : match,
    );
}
