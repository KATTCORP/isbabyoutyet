import { redactPersonalData } from "@workspace/sentry/personal-data";

/**
 * A booking's page is `/booking/<token>`, and whoever has the token sees
 * the booking. Error reports and traces carry URLs (the page's own, the
 * navigation breadcrumbs, the request), so the token is cut out of
 * everything sent to Sentry: `/booking/[token]`, in a URL-encoded link
 * (`?redirect=%2Fbooking%2F…`, or `%252Fbooking%252F…` encoded twice) too.
 */
const BOOKING_TOKEN_IN_PATH = /((?:\/|%(?:25)?2F)booking(?:\/|%(?:25)?2F))[\w-]+/gi;

/** @internal Exported for tests. */
export function redactBookingTokens(text: string) {
  return text.replaceAll(BOOKING_TOKEN_IN_PATH, "$1[token]");
}

/**
 * An admin's calendar of every class is `/calendar/admin/<token>.ics`, and
 * whoever has the address sees it, so its token is cut out the same way.
 */
const CALENDAR_TOKEN_IN_PATH = /(\/calendar\/admin\/)[A-Za-z0-9_-]+/gi;

/** The same address URL-encoded, once or twice, as in a `?redirect=` or a logged query. */
const CALENDAR_TOKEN_IN_ENCODED_PATH =
  /(%(?:25)?2Fcalendar%(?:25)?2Fadmin%(?:25)?2F)[A-Za-z0-9_-]+/gi;

function redactCalendarTokens(text: string) {
  return text
    .replaceAll(CALENDAR_TOKEN_IN_PATH, "$1[token]")
    .replaceAll(CALENDAR_TOKEN_IN_ENCODED_PATH, "$1[token]");
}

/**
 * An admin's personal access token for the MCP server (`sbs_mcp_…`) works
 * as their key to the courses. It travels in a request header, never a
 * URL, but should one ever end up in an error, it is cut out too.
 */
const MCP_TOKEN = /\bsbs_mcp_[A-Za-z0-9_-]+/g;

function redactMcpTokens(text: string) {
  return text.replaceAll(MCP_TOKEN, "sbs_mcp_[token]");
}

/**
 * A participant's phone number: any in E.164 (`+46701234567`), and a
 * Swedish mobile as people type it (`070-123 45 67`, `+46 (0)70 123 45 67`).
 * Not inside a word, a longer number or a date.
 */
const PHONE =
  /(?:(?<=\\[nrt])|(?<![\w+.-]))(?:\+[1-9]\d{7,14}|(?:(?:\+|00)46[ -]?(?:\(0\)[ -]?)?|0)7[02369](?:[ .-]?\d){7})(?!\w)/g;

/**
 * Every secret above, and personal data (email addresses, phone numbers,
 * personnummer, password-reset links), cut out of what is sent to Sentry:
 * errors, the server's logs and the backend's logs forwarded from Convex.
 */
export function redactSecrets(text: string) {
  return redactPersonalData(
    redactMcpTokens(redactCalendarTokens(redactBookingTokens(text))),
  ).replaceAll(PHONE, "[phone]");
}
