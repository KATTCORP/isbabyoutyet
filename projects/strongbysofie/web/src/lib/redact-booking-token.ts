/**
 * A booking's page is `/booking/<token>`, and whoever has the token sees
 * the booking. Error reports and traces carry URLs (the page's own, the
 * navigation breadcrumbs, the request), so the token is cut out of
 * everything sent to Sentry: `/booking/[token]`.
 */
const BOOKING_TOKEN_IN_PATH = /(\/booking\/)[A-Za-z0-9_-]+/g;

/** @internal Exported for tests. */
export function redactBookingTokens(text: string) {
  return text.replaceAll(BOOKING_TOKEN_IN_PATH, "$1[token]");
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

/** Every secret above, cut out of what is sent to Sentry. */
export function redactSecrets(text: string) {
  return redactMcpTokens(redactBookingTokens(text));
}
