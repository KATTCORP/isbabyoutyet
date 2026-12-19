/**
 * Swedish organisation numbers: reading what someone typed, and checking
 * it. Pure. A sole trader's is her personnummer, which is sensitive:
 * nothing here logs one or puts one in an error.
 */

/**
 * Whether the last of `digits` is the Luhn ("mod 10") check digit of the
 * rest, as in the ten digits of a personnummer or an organisation number.
 */
export function hasLuhnCheckDigit(digits: string) {
  if (!/^\d+$/.test(digits)) {
    return false;
  }
  const values = [...digits].map((character, index) => {
    // Counted from the check digit: every second digit is doubled.
    const doubled = (digits.length - index) % 2 === 0;
    const value = Number(character) * (doubled ? 2 : 1);
    return value > 9 ? value - 9 : value;
  });
  const sum = values.reduce((total, value) => total + value, 0);
  return sum % 10 === 0;
}

const ORGANISATION_NUMBER = /^(?:\d{2})?(\d{6})-?(\d{4})$/;

/**
 * An organisation number as `NNNNNN-NNNN`, or `null` when `input` isn't
 * one. A sole trader's is her personnummer, so the twelve-digit form is
 * accepted and loses its century. The last digit must be the Luhn check
 * digit.
 */
export function normalizeOrganisationNumber(input: string): string | null {
  const match = ORGANISATION_NUMBER.exec(input.trim());
  const [, first = "", last = ""] = match ?? [];
  if (!hasLuhnCheckDigit(`${first}${last}`) || first.length === 0) {
    return null;
  }
  return `${first}-${last}`;
}
