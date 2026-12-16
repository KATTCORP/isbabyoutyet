import { describe, expect, it } from "vitest";

import {
  EARLY_ACCESS_MAX_AGE_SECONDS,
  isInviteCode,
  signEarlyAccessToken,
  verifyEarlyAccessToken,
} from "@/lib/early-access-token";
import type { EarlyAccessSecrets } from "@/lib/early-access-token";

const secrets: EarlyAccessSecrets = {
  inviteCode: "orange-kettlebell-42",
  signingSecret: "test-signing-secret-at-least-32-chars",
};

const NOW = Date.UTC(2026, 11, 16, 9, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

describe("isInviteCode", () => {
  it("accepts the code, ignoring surrounding spaces", async () => {
    expect(await isInviteCode("orange-kettlebell-42", secrets)).toBe(true);
    expect(await isInviteCode("  orange-kettlebell-42\n", secrets)).toBe(true);
  });

  it.each(["", "orange-kettlebell-4", "Orange-kettlebell-42", "orange-kettlebell-420"])(
    "refuses %j",
    async (attempt) => {
      expect(await isInviteCode(attempt, secrets)).toBe(false);
    },
  );
});

describe("early-access tokens", () => {
  it("are valid for about 90 days and hold no code", async () => {
    const token = await signEarlyAccessToken({ nowMs: NOW, secrets });

    expect(token).toMatch(/^v1\.\d+\.[\w-]+$/);
    expect(token).not.toContain(secrets.inviteCode);
    expect(EARLY_ACCESS_MAX_AGE_SECONDS).toBe(90 * 24 * 60 * 60);
    expect(await verifyEarlyAccessToken(token, { nowMs: NOW, secrets })).toBe(true);
    expect(await verifyEarlyAccessToken(token, { nowMs: NOW + 89 * DAY, secrets })).toBe(true);
    expect(await verifyEarlyAccessToken(token, { nowMs: NOW + 90 * DAY, secrets })).toBe(false);
  });

  it("refuse a token signed with another secret", async () => {
    const token = await signEarlyAccessToken({
      nowMs: NOW,
      secrets: { ...secrets, signingSecret: "someone-elses-secret" },
    });

    expect(await verifyEarlyAccessToken(token, { nowMs: NOW, secrets })).toBe(false);
  });

  it("stop working when the invite code changes", async () => {
    const token = await signEarlyAccessToken({ nowMs: NOW, secrets });

    expect(
      await verifyEarlyAccessToken(token, {
        nowMs: NOW,
        secrets: { ...secrets, inviteCode: "a-new-code" },
      }),
    ).toBe(false);
  });

  it("refuse a token whose expiry was pushed out", async () => {
    const token = await signEarlyAccessToken({ nowMs: NOW, secrets });
    const [version, expiry, signature] = token.split(".");
    const extended = `${version}.${Number(expiry) + 1}.${signature}`;

    expect(await verifyEarlyAccessToken(extended, { nowMs: NOW, secrets })).toBe(false);
  });

  it("refuse a token that claims to last longer than 90 days", async () => {
    const token = await signEarlyAccessToken({ nowMs: NOW + 30 * DAY, secrets });

    // Signed 30 days in the future: from today it would last 120 days.
    expect(await verifyEarlyAccessToken(token, { nowMs: NOW, secrets })).toBe(false);
  });

  it.each([
    "",
    "v1",
    "v1.123",
    "v2.1797000000.abc",
    "v1.soon.abc",
    "v1.1797000000.abc.extra",
    "v1.-1.abc",
    `v1.${Math.floor(NOW / 1000) + 60}.too-short`,
  ])("refuse the malformed token %j", async (token) => {
    expect(await verifyEarlyAccessToken(token, { nowMs: NOW, secrets })).toBe(false);
  });
});
