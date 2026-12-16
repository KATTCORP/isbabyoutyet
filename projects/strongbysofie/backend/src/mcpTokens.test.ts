import { expect, test } from "vitest";
import { hashAccessToken } from "./accessToken";
import {
  MCP_TOKEN_PREFIX,
  hashMcpToken,
  isMcpToken,
  mcpTokenExpiresAt,
  mcpTokenPrefix,
  mcpTokenState,
  newMcpToken,
} from "./mcpTokens";

test("a token is sbs_mcp_ and 256 random bits, different every time", () => {
  const tokens = Array.from({ length: 20 }, () => newMcpToken());
  for (const token of tokens) {
    expect(token.startsWith(MCP_TOKEN_PREFIX)).toBe(true);
    expect(token).toHaveLength(MCP_TOKEN_PREFIX.length + 43);
    expect(isMcpToken(token)).toBe(true);
  }
  expect(new Set(tokens).size).toBe(tokens.length);
});

test("only text with a token's shape counts as one", () => {
  const token = newMcpToken();
  expect(isMcpToken(`${token}x`)).toBe(false);
  expect(isMcpToken(token.slice(MCP_TOKEN_PREFIX.length))).toBe(false);
  expect(isMcpToken(`Bearer ${token}`)).toBe(false);
  expect(isMcpToken("")).toBe(false);
});

test("a token is stored as its SHA-256 hash, and recognised by its first characters", async () => {
  const token = "sbs_mcp_abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ";
  const hash = await hashMcpToken(token);
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(hash).toBe(await hashAccessToken(token));
  expect(hash).not.toContain("abcdefghijklmnop");
  expect(mcpTokenPrefix(token)).toBe("sbs_mcp_abcd");
});

test("a token expires after the days chosen, or never", () => {
  const createdAt = Date.parse("2026-12-16T12:00:00.000Z");
  expect(mcpTokenExpiresAt({ createdAt, lifetime: 90 })).toBe(
    Date.parse("2027-03-16T12:00:00.000Z"),
  );
  expect(mcpTokenExpiresAt({ createdAt, lifetime: null })).toBeNull();
});

test("a token is active until it is revoked or expires", () => {
  const now = 1000;
  expect(mcpTokenState({ now, token: { expiresAt: null, revokedAt: null } })).toBe("active");
  expect(mcpTokenState({ now, token: { expiresAt: 1001, revokedAt: null } })).toBe("active");
  expect(mcpTokenState({ now, token: { expiresAt: 1000, revokedAt: null } })).toBe("expired");
  expect(mcpTokenState({ now, token: { expiresAt: 1001, revokedAt: 5 } })).toBe("revoked");
});
