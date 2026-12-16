/**
 * Swedish personal identity numbers (personnummer) and organisation numbers:
 * reading what someone typed, and checking it. Pure. A personnummer is
 * sensitive: nothing here logs one or puts one in an error.
 */
import { isIsoDate } from "./courseRules";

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

/** The separator before the last four digits: a dash, a space, or `+` for someone who is 100 or older. */
const TWELVE_DIGITS = /^(\d{4})(\d{2})(\d{2})[-+ ]?(\d{4})$/;
const TEN_DIGITS = /^(\d{2})(\d{2})(\d{2})([-+ ]?)(\d{4})$/;

/** A coordination number (samordningsnummer) adds 60 to the day of birth. */
const COORDINATION_DAY_OFFSET = 60;

type BirthParts = { readonly day: string; readonly month: string; readonly year: number };

function birthDate(parts: BirthParts) {
  const day = Number(parts.day);
  const realDay = day > COORDINATION_DAY_OFFSET ? day - COORDINATION_DAY_OFFSET : day;
  const year = String(parts.year).padStart(4, "0");
  return `${year}-${parts.month}-${String(realDay).padStart(2, "0")}`;
}

/** What someone typed as their personnummer, and the day it is checked on. */
export type PersonalNumberInput = {
  readonly input: string;
  /** `YYYY-MM-DD` in Stockholm: nobody is born after it, and it decides the century of a short number. */
  readonly today: string;
};

/**
 * A personnummer as twelve digits (`YYYYMMDDNNNN`), or `null` when `input`
 * isn't one. Accepts `YYYYMMDD-NNNN`, `YYYYMMDDNNNN`, `YYMMDD-NNNN` and
 * `YYMMDDNNNN`, with a space in place of the dash too; a short number is the
 * most recent such birthday that isn't after `today`, or a century before
 * that when it is written with `+` (`YYMMDD+NNNN`: 100 or older). The date must be a real one that has happened, and the
 * last digit must be the Luhn check digit. Coordination numbers (the day
 * plus 60) pass too.
 */
export function normalizePersonalNumber(opts: PersonalNumberInput): string | null {
  const text = opts.input.trim();
  const long = TWELVE_DIGITS.exec(text);
  const short = long ? null : TEN_DIGITS.exec(text);
  const [, yearText = "", month = "", day = ""] = long ?? short ?? [];
  const serial = long?.[4] ?? short?.[5] ?? "";
  if (serial.length === 0 || !isIsoDate(opts.today)) {
    return null;
  }
  let year = Number(yearText);
  if (short) {
    const thisCentury = Math.floor(Number(opts.today.slice(0, 4)) / 100) * 100;
    year += thisCentury;
    if (birthDate({ day, month, year }) > opts.today) {
      year -= 100;
    }
    // `+` instead of the dash: they have turned 100, so they were born a century before that.
    if (short[4] === "+") {
      year -= 100;
    }
  }
  const born = birthDate({ day, month, year });
  if (!isIsoDate(born) || born > opts.today) {
    return null;
  }
  const yearDigits = String(year).padStart(4, "0");
  if (!hasLuhnCheckDigit(`${yearDigits.slice(2)}${month}${day}${serial}`)) {
    return null;
  }
  return `${yearDigits}${month}${day}${serial}`;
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
