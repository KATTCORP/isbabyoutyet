/**
 * Personal data and secrets that no app sends to Sentry, whatever it logs
 * or throws. Each app adds its own secrets (Strong by Sofie's booking
 * tokens, say) on top.
 *
 * These patterns run over one string at a time (`redactIntegration` and
 * `beforeSendLog` walk an event and redact each string in it), never over
 * serialized JSON, so a replacement can't break the event. Each runs in
 * time linear in the text (`personal-data.test.ts` times them on 100 KB of
 * the worst input for each): text in an event or a log can be anyone's.
 *
 * Text often comes from `object-inspect` (Convex's `console`), where a
 * newline in a string is written `\n`: a match may start right after such a
 * literal `\n`, `\r` or `\t` as if it were a space.
 */

/** A digit, ASCII or fullwidth (`０`–`９`). */
const DIGIT = String.raw`[0-9\uFF10-\uFF19]`;
/** What may stand between a personnummer's date and its last four: dashes of every kind, `+`, spaces. */
const SEPARATOR = String.raw`[-+\u2010-\u2015\u2212\uFE63\uFF0B\uFF0D \u00A0\u2007\u202F]`;

/**
 * Before a personnummer: not inside a word or number, nor at the end of a
 * run like `backup-20261218` (a letter or digit, then `-`, `+`, `.` or
 * `/`), unless right after a literal `\n`, `\r` or `\t`.
 */
const NUMBER_START = String.raw`(?:(?<=\\[nrt])|(?<![\p{L}\p{N}\\])(?<![\p{L}\p{N}][-+./]))`;
/** After one: not inside a word or number, nor going on as `-abc`, `+1`, `.9` (a UUID, a file name). */
const NUMBER_END = String.raw`(?![\p{L}\p{N}])(?![-+./][\p{L}\p{N}])`;

/**
 * A Swedish personal identity number (personnummer, or samordningsnummer
 * with 60 added to the day): ten digits (`YYMMDD`, then four) or twelve
 * (`YYYYMMDD`, then four), with a dash, `+`, a space or nothing between.
 * {@link isPersonalIdentityNumber} decides whether a match is one.
 */
const PERSONAL_IDENTITY_NUMBER = new RegExp(
  `${NUMBER_START}(?:1[89]|20)?${DIGIT}{6}${SEPARATOR}?${DIGIT}{4}${NUMBER_END}`,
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
 * A real date of birth and a valid check digit, however it is written:
 * that is what tells `198507099805` or `850709-9805` from an order number,
 * a phone number or a date and a time (`261218-1430`).
 */
function isPersonalIdentityNumber(match: string) {
  const digits = match
    .replaceAll(/[\uFF10-\uFF19]/g, (char) => String((char.codePointAt(0) ?? 0) - 0xff_10))
    .replaceAll(/\D/g, "");
  const tenDigits = digits.slice(-10);
  return (
    isBirthDate({
      day: Number(tenDigits.slice(4, 6)),
      month: Number(tenDigits.slice(2, 4)),
      year: digits.length === 12 ? Number(digits.slice(0, 4)) : null,
    }) && passesLuhn(tenDigits)
  );
}

/**
 * An email address, international ones too (`åsa@bröd.se`), and one
 * URL-encoded in a link, once or twice (`anna%40x.se`, `anna%2540x.se`).
 * Not one right after `//` (the key in a Sentry DSN,
 * `https://<key>@o1.ingest.sentry.io/1`), nor an image at a pixel density
 * (`logo@2x.png`).
 */
const EMAIL =
  /(?:(?<=\\[nrt])|(?<![\p{L}\p{N}._%+\\-]))(?<!\/\/)[\p{L}\p{N}._%+-]+(?:@|%40|%2540)(?!\d+x\.(?:png|jpe?g|gif|webp|avif|svg)(?![\p{L}\p{N}]))[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}(?![\p{L}\p{N}])/giu;

/**
 * A one-time key in a link: a password reset or email verification
 * (`?token=…`, Better Auth's `/reset-password/<token>`), an OAuth `code`,
 * `access_token` or `id_token` (in a query or a `#fragment`), also inside a
 * URL-encoded link, once or twice (`%3Ftoken%3D…`, `%253Ftoken%253D…`). A
 * span's `url.query` has no `?`, so a text without spaces may begin with one
 * (unless its value is cut out already: `TOKEN=[secret]`).
 */
const TOKEN_IN_QUERY =
  /((?:^(?=\S+$)(?!\w+=\[)|[?&#;]|%(?:25)?(?:3F|26|23))(?:access_token|id_token|refresh_token|token|code)(?:=|%(?:25)?3D))[^&#\s"'\\]+/gi;
const RESET_TOKEN_IN_PATH =
  /((?:\/|%(?:25)?2F)reset-password(?:\/|%(?:25)?2F))(?:[\w.~-]|%(?!(?:25)?2F)[0-9A-F]{2})+/gi;

/**
 * A Web Push subscription's endpoint: its path is the browser's own address
 * at the push service (Google, Mozilla, Apple, Microsoft), so only the
 * service is kept.
 */
const PUSH_ENDPOINT =
  /(https:\/\/(?:fcm\.googleapis\.com|android\.googleapis\.com|[\w.-]*push\.services\.mozilla\.com|web\.push\.apple\.com|[\w.-]+\.notify\.windows\.com))\/[^\s"'\\]+/g;

/**
 * Secrets of a recognisable shape, should one ever end up in an error or a
 * log: a Resend API key (`re_<id>_<secret>`), a webhook signing secret
 * (`whsec_…`), a JWT (Convex and Better Auth sessions), and the credentials
 * after `Bearer`, `Authorization: Token` or `Basic`.
 */
const RESEND_API_KEY = /(?<!\w)re_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}(?!\w)/g;
const WEBHOOK_SECRET = /(?<!\w)whsec_[\w+/=]{8,}/g;
const JWT = /(?<![\w-])eyJ[\w-]{4,}\.eyJ[\w-]{4,}\.[\w-]*/g;
const BEARER_TOKEN = /(?<!\w)(Bearer|Authorization:\s*Token)\s+[\w.~+/[\]-]{8,}=*/gi;
/** Basic credentials: base64 with a digit or `+/=` in it, so not "Basic plan" or "basic authentication". */
const BASIC_CREDENTIALS = /(?<!\w)Basic\s+(?=[A-Za-z0-9]*[0-9+/=])[A-Za-z0-9+/]{8,}={0,2}/g;

/**
 * The value given to a variable named like a secret, in an env file,
 * code, object-inspect or JSON (`VAPID_PRIVATE_KEY=…`,
 * `BETTER_AUTH_SECRET: 'a b'`, `"apiKey":"…"`): VAPID keys and Better Auth
 * secrets have no shape of their own. A name and its `=` or `:` are found
 * first, and the value read only after a secret's name, so the pattern
 * stays linear and a value is never taken for the next name.
 */
const NAME_AND_SEPARATOR = /(?<![\w$-])(\\?["']|)([A-Za-z_][\w-]*)\1(\s*[=:]\s*)/g;

/** A value in quotes (newlines too: a PEM key), or in escaped quotes inside a JSON string. */
const QUOTED = {
  "'": /'(?:[^'\\]|\\[\s\S])*'/y,
  '"': /"(?:[^"\\]|\\[\s\S])*"/y,
  "\\": /\\"(?:[^"\\]|\\[^"])*\\"/y,
} as const satisfies Record<string, RegExp>;
const UNQUOTED = /[^\s"',;}&]+/y;

/** How far a `{…}` or `[…]` value is looked into for its end. */
const MAX_BRACKETED = 200;

/** A value that is no secret: a flag (`hasPassword: true`), nothing, a small count, a placeholder. */
const NOT_A_SECRET = /^(?:true|false|null|undefined|\d{1,4}|""|''|\\"\\"|\[[A-Za-z ]*\]|\{\})$/;

/** A name whose last word is a secret's (`TOKEN`, `apiKey`, `x-api-key`), but not `MAX_TOKENS` or `TOKEN_COUNT`. */
const SECRET_NAME =
  /(?:^|_)(?:SECRET|PASSWORD|PASSWD|TOKEN|API_KEY|APIKEY|PRIVATE_KEY|SECRET_KEY|ACCESS_KEY)$/;

function isSecretName(name: string) {
  // Most names end in no secret's word: answered without rewriting them.
  if (!/(?:secret|passw(?:or)?d|token|key)$/i.test(name)) {
    return false;
  }
  return SECRET_NAME.test(
    name
      .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replaceAll("-", "_")
      .toUpperCase(),
  );
}

/** Where a `{…}` or `[…]` value starting at `start` ends, or `null` when it doesn't soon. */
function bracketedEnd(text: string, start: number) {
  const open = text.charAt(start);
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  for (let index = start; index < Math.min(text.length, start + MAX_BRACKETED); index++) {
    const char = text.charAt(index);
    depth += char === open ? 1 : char === close ? -1 : 0;
    if (depth === 0) {
      return index + 1;
    }
  }
  return null;
}

/** Quotes known to have no closing one from a point on (so no value is read past it twice). */
type Unclosed = Map<string, number>;

/** The value at `start`, or `null` when there is none to redact. */
function readValue(text: string, at: { readonly start: number; readonly unclosed: Unclosed }) {
  const { start, unclosed } = at;
  const first = text.charAt(start);
  if (first === "{" || first === "[") {
    const end = bracketedEnd(text, start);
    return end === null ? null : text.slice(start, end);
  }
  const quote = text.startsWith(String.raw`\"`, start) ? "\\" : first;
  if (quote === '"' || quote === "'" || quote === "\\") {
    if ((unclosed.get(quote) ?? Infinity) <= start) {
      return null;
    }
    const pattern = QUOTED[quote];
    pattern.lastIndex = start;
    const quoted = pattern.exec(text)?.[0];
    if (quoted === undefined) {
      unclosed.set(quote, start);
    }
    return quoted ?? null;
  }
  UNQUOTED.lastIndex = start;
  return UNQUOTED.exec(text)?.[0] ?? null;
}

/** `value` replaced, in the quotes or brackets it had. */
function secretIn(value: string) {
  if (value.startsWith(String.raw`\"`)) {
    return String.raw`\"[secret]\"`;
  }
  if (/^["']/.test(value)) {
    return `${value.charAt(0)}[secret]${value.charAt(0)}`;
  }
  return "[secret]";
}

function redactAssignments(text: string) {
  let redacted = "";
  let copied = 0;
  const unclosed: Unclosed = new Map();
  for (const match of text.matchAll(NAME_AND_SEPARATOR)) {
    const valueStart = match.index + match[0].length;
    if (match.index < copied || !isSecretName(match[2] ?? "")) {
      continue;
    }
    const value = readValue(text, { start: valueStart, unclosed });
    if (value === null || NOT_A_SECRET.test(value)) {
      continue;
    }
    redacted += `${text.slice(copied, valueStart)}${secretIn(value)}`;
    copied = valueStart + value.length;
  }
  return redacted + text.slice(copied);
}

/**
 * Cuts email addresses, Swedish personal identity numbers, Web Push
 * endpoints, the one-time keys in password-reset and verification links
 * and secrets of a known shape out of `text`.
 */
export function redactPersonalData(text: string) {
  return redactAssignments(text)
    .replaceAll(PUSH_ENDPOINT, "$1/[endpoint]")
    .replaceAll(JWT, "[jwt]")
    .replaceAll(BEARER_TOKEN, "$1 [token]")
    .replaceAll(BASIC_CREDENTIALS, "Basic [token]")
    .replaceAll(RESEND_API_KEY, "re_[secret]")
    .replaceAll(WEBHOOK_SECRET, "whsec_[secret]")
    .replaceAll(TOKEN_IN_QUERY, "$1[token]")
    .replaceAll(RESET_TOKEN_IN_PATH, "$1[token]")
    .replaceAll(EMAIL, "[email]")
    .replaceAll(PERSONAL_IDENTITY_NUMBER, (match) =>
      isPersonalIdentityNumber(match) ? "[personnummer]" : match,
    );
}
