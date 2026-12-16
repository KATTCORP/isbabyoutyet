/**
 * Reading a phone number someone typed, shared by the booking form and
 * `bookings.start` so the browser and the server agree. A number without a
 * country code is read as Swedish; one that starts with `+` or `00` may be
 * from anywhere. Stored as E.164 (`+46701234567`), shown the way it is
 * written in Sweden (`070-123 45 67`) or, for other countries, with its
 * country code (`+44 7700900123`).
 *
 * Swedish numbers are checked against the Swedish numbering plan's shape
 * (a mobile is 07x and seven more digits, a landline an area code and five
 * to eight digits). Other countries are only checked as E.164: a country
 * code and six to fourteen more digits.
 */

const SWEDEN = "46";

/** Swedish area codes of two digits (after the 0); Stockholm's is the only one of one, the rest have three. */
const TWO_DIGIT_AREA_CODES = new Set([
  "11",
  "13",
  "16",
  "18",
  "19",
  "21",
  "23",
  "26",
  "31",
  "33",
  "35",
  "36",
  "40",
  "42",
  "44",
  "46",
  "54",
  "60",
  "63",
  "90",
]);

/** Country calling codes of one and two digits; every other one has three. */
const SHORT_COUNTRY_CODES = new Set([
  "1",
  "7",
  "20",
  "27",
  "30",
  "31",
  "32",
  "33",
  "34",
  "36",
  "39",
  "40",
  "41",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "49",
  "51",
  "52",
  "53",
  "54",
  "55",
  "56",
  "57",
  "58",
  "60",
  "61",
  "62",
  "63",
  "64",
  "65",
  "66",
  "81",
  "82",
  "84",
  "86",
  "90",
  "91",
  "92",
  "93",
  "94",
  "95",
  "98",
]);

/** The country calling code a number in international form starts with. */
function countryCodeOf(digits: string) {
  const length = [1, 2].find((candidate) => SHORT_COUNTRY_CODES.has(digits.slice(0, candidate)));
  return digits.slice(0, length ?? 3);
}

/** A Swedish number without its leading 0: a mobile (7x and seven digits) or a landline (seven to nine digits). */
function isSwedishNational(digits: string) {
  return digits.startsWith("7") ? /^7[02369]\d{7}$/.test(digits) : /^[1-689]\d{6,8}$/.test(digits);
}

/**
 * A phone number as E.164 (`+46701234567`), or `null` when it isn't one.
 * Spaces, dashes, dots and brackets are ignored. Accepts `070-123 45 67`,
 * `0701234567`, `+46 70 123 45 67`, `+46 (0)70 123 45 67`, `0046 70…`,
 * Swedish landlines (`040-12 34 56`), and other countries' numbers with
 * their country code (`+44 7700 900123`, `0044…`).
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replaceAll(/[\s\-().]/g, "");
  const international = /^(?:\+|00)(\d+)$/.exec(compact)?.[1];
  if (international === undefined) {
    const national = /^0(\d+)$/.exec(compact)?.[1] ?? "";
    return isSwedishNational(national) ? `+${SWEDEN}${national}` : null;
  }
  if (international.startsWith(SWEDEN)) {
    // "+46 (0)70 …": the 0 of the national form is sometimes kept.
    const national = international.slice(SWEDEN.length).replace(/^0/, "");
    return isSwedishNational(national) ? `+${SWEDEN}${national}` : null;
  }
  const subscriber = international.slice(countryCodeOf(international).length);
  const valid =
    /^[1-9]\d*$/.test(international) &&
    international.length <= 15 &&
    subscriber.length >= 6 &&
    subscriber.length <= 14;
  return valid ? `+${international}` : null;
}

/** A Swedish subscriber number in the groups it is read out in: `123 45 67`, `12 34 56`. */
function grouped(digits: string) {
  const first = digits.length % 2 === 0 ? 2 : 3;
  const rest = digits.slice(first).match(/\d{2}/g) ?? [];
  return [digits.slice(0, first), ...rest].join(" ");
}

function swedishAreaCodeLength(national: string) {
  if (national.startsWith("7")) {
    return 2;
  }
  if (national.startsWith("8")) {
    return 1;
  }
  return TWO_DIGIT_AREA_CODES.has(national.slice(0, 2)) ? 2 : 3;
}

/**
 * A stored number (`normalizePhone`'s E.164) as people read it: a Swedish
 * one the Swedish way (`070-123 45 67`, `040-12 34 56`), another country's
 * with its country code apart (`+44 7700900123`). Anything else comes back
 * as it is.
 */
export function formatPhone(e164: string) {
  const digits = /^\+(\d+)$/.exec(e164)?.[1];
  if (digits === undefined) {
    return e164;
  }
  if (digits.startsWith(SWEDEN)) {
    const national = digits.slice(SWEDEN.length);
    const area = swedishAreaCodeLength(national);
    return `0${national.slice(0, area)}-${grouped(national.slice(area))}`;
  }
  const code = countryCodeOf(digits);
  return `+${code} ${digits.slice(code.length)}`;
}
