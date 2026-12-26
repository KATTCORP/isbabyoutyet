/**
 * `text` with no-break spaces, so it stays on one line: for short things
 * that read as one, like "19 januari 2027", "1 650 kr" or a Swish number.
 */
export function noBreak(text: string) {
  return text.replaceAll(" ", "\u00A0");
}

/**
 * `text` with ordinary spaces again and no word joiners (U+2060, which keep
 * "10:00–11:00" whole): for what isn't laid out as a page, like a CSV file.
 */
export function plainSpaces(text: string) {
  return text.replaceAll("\u00A0", " ").replaceAll("\u2060", "");
}
