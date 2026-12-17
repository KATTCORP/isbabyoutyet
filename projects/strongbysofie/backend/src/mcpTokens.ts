/**
 * Personal access tokens for the admin MCP server (`/api/mcp`): what an AI
 * agent sends as `Authorization: Bearer <token>` to manage courses as the
 * admin who created it.
 *
 * A token is `sbs_mcp_` and 256 random bits (base64url, 43 characters). Only
 * its SHA-256 hash is stored, and a token is only ever looked up by that
 * hash; the plain token is shown once, when it is made. Its first
 * characters (`sbs_mcp_ab12`) are kept so the admin can tell tokens apart.
 */
import { hashAccessToken } from "./accessToken";

export const MCP_TOKEN_PREFIX = "sbs_mcp_";

const TOKEN_BYTES = 32;

/** `sbs_mcp_` and 32 bytes as base64url without padding. */
const MCP_TOKEN_PATTERN = /^sbs_mcp_[A-Za-z0-9_-]{43}$/;

/** How much of a token is kept in the clear to recognise it: the prefix and four characters. */
const VISIBLE_LENGTH = MCP_TOKEN_PREFIX.length + 4;

function base64Url(bytes: Uint8Array) {
  const binary = [...bytes].map((byte) => String.fromCodePoint(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** A new token. */
export function newMcpToken() {
  return `${MCP_TOKEN_PREFIX}${base64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)))}`;
}

/** Whether `text` has a token's shape, before anything is hashed or looked up. */
export function isMcpToken(text: string) {
  return MCP_TOKEN_PATTERN.test(text);
}

/** The token's SHA-256 hash, as hex: what is stored and looked up. */
export async function hashMcpToken(token: string) {
  return await hashAccessToken(token);
}

/** What the admin sees of a token after it was made: `sbs_mcp_ab12`. */
export function mcpTokenPrefix(token: string) {
  return token.slice(0, VISIBLE_LENGTH);
}

/** How long a new token lasts, in days; `null` never expires. 90 days unless chosen. */
export const MCP_TOKEN_LIFETIMES = [30, 90, 365, null] as const;

export type McpTokenLifetime = (typeof MCP_TOKEN_LIFETIMES)[number];

export const DEFAULT_MCP_TOKEN_LIFETIME = 90 satisfies McpTokenLifetime;

const DAY_MS = 24 * 60 * 60 * 1000;

/** When a token made at `createdAt` (ms) stops working; `null` never. */
export function mcpTokenExpiresAt(opts: { createdAt: number; lifetime: McpTokenLifetime }) {
  return opts.lifetime === null ? null : opts.createdAt + opts.lifetime * DAY_MS;
}

/** A token's name: what the admin calls it, e.g. "Claude på min dator". */
export const MCP_TOKEN_NAME_MAX = 60;

/** How many tokens an admin may have that still work (not revoked, not expired). */
export const MAX_ACTIVE_MCP_TOKENS = 10;

/** Calls one token may make per window before it gets `429` (every request counts). */
export const MCP_RATE_LIMIT = { calls: 120, windowMs: 60_000 } as const satisfies {
  calls: number;
  windowMs: number;
};

/** Most courses one `create_courses` call may add. */
export const MAX_MCP_BATCH = 50;

/** How long the "Senaste API-anrop" log keeps a call. */
export const MCP_AUDIT_RETENTION_DAYS = 90;

/** Why a token can't be made (`mcpTokens.create`), as `ConvexError` data `{ code: "TOKEN_REJECTED", problem }`. */
export type McpTokenProblem = "NAME_INVALID" | "TOO_MANY_TOKENS";

/** Where a token stands. */
export type McpTokenState = "active" | "expired" | "revoked";

export function mcpTokenState(opts: {
  now: number;
  token: { expiresAt: number | null; revokedAt: number | null };
}): McpTokenState {
  if (opts.token.revokedAt !== null) {
    return "revoked";
  }
  if (opts.token.expiresAt !== null && opts.token.expiresAt <= opts.now) {
    return "expired";
  }
  return "active";
}

/**
 * The tools the MCP server offers. Courses only (and, to read, the venues a
 * course can be at): nothing about bookings, customers or settings.
 */
export const MCP_TOOLS = [
  "list_courses",
  "get_course",
  "create_course",
  "create_courses",
  "update_course",
  "set_course_status",
  "delete_course",
  "list_venues",
] as const;

export type McpToolName = (typeof MCP_TOOLS)[number];

/** How a logged call ended. */
export const MCP_CALL_OUTCOMES = ["ok", "rejected", "not_found", "invalid_arguments"] as const;

export type McpCallOutcome = (typeof MCP_CALL_OUTCOMES)[number];
