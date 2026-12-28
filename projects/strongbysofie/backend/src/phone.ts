/**
 * Reading a phone number someone typed: the booking form's optional one
 * (`bookingRules.ts`), and a Swish number that is a mobile
 * (`normalizeSwish` in `payment.ts`). A number without a country code is
 * read as Swedish; one that starts with `+` or `00` may be from anywhere. The
 * answer is E.164 (`+46701234567`).
 *
 * Swedish numbers are checked against the Swedish numbering plan's shape
 * (a mobile is 07x and seven more digits, a landline an area code and five
 * to eight digits). Other countries are only checked as E.164: a country
 * code and six to fourteen more digits.
 */

const SWEDEN = "46";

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
 * Spaces, dashes of every kind, dots, brackets and the invisible marks a
 * phone puts around a copied number are ignored. Accepts `070-123 45 67`,
 * `0701234567`, `+46 70 123 45 67`, `+46 (0)70 123 45 67`, `0046 70…`,
 * Swedish landlines (`040-12 34 56`), and other countries' numbers with
 * their country code (`+44 7700 900123`, `0044…`).
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replaceAll(/[\s().\p{Pd}\p{Cf}]/gu, "");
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

/**
 * An E.164 number as Sofie reads it: a Swedish mobile as `070-123 45 67`
 * (text in a spreadsheet too, where `+46…` would be a formula or a number),
 * any other as it is.
 */
export function formatPhone(e164: string) {
  return e164.replace(/^\+46(7\d)(\d{3})(\d{2})(\d{2})$/, "0$1-$2 $3 $4");
}
