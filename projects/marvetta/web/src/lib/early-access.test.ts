import { describe, expect, it } from "vitest";

import { earlyAccessPostResponse } from "@/lib/early-access";
import { EARLY_ACCESS_COOKIE, verifyEarlyAccessToken } from "@/lib/early-access-token";
import type { EarlyAccessSecrets } from "@/lib/early-access-token";

const secrets: EarlyAccessSecrets = {
  inviteCode: "orange-kettlebell-42",
  signingSecret: "test-signing-secret-at-least-32-chars",
};

const NOW = Date.UTC(2026, 11, 16, 9, 0, 0);

function post(fields: Record<string, string>) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    body.set(name, value);
  }
  return new Request("https://marvetta.com/early-access", { body, method: "POST" });
}

async function answer(
  fields: Record<string, string>,
  withSecrets: EarlyAccessSecrets | null = secrets,
) {
  return await earlyAccessPostResponse(post(fields), { now: () => NOW, secrets: withSecrets });
}

describe("POST /early-access", () => {
  it("sets a signed, httpOnly, Secure, SameSite=Lax cookie for the right code", async () => {
    const response = await answer({ code: " orange-kettlebell-42 " });

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/early-access?status=unlocked");
    const cookie = response.headers.get("Set-Cookie") ?? "";
    expect(cookie).toMatch(
      new RegExp(
        `^${EARLY_ACCESS_COOKIE}=v1\\.\\d+\\.[\\w-]+; Path=/; Max-Age=7776000; HttpOnly; Secure; SameSite=Lax$`,
      ),
    );
    expect(cookie).not.toContain(secrets.inviteCode);
    const token = cookie.slice(EARLY_ACCESS_COOKIE.length + 1, cookie.indexOf(";"));
    expect(await verifyEarlyAccessToken(token, { nowMs: NOW, secrets })).toBe(true);
  });

  const wrongPosts: Array<Record<string, string>> = [
    { code: "orange-kettlebell-41" },
    { code: "" },
    {},
    { code: "x".repeat(201) },
  ];

  it.each(wrongPosts)(
    "sends a wrong code (%j) back to the form, without a cookie",
    async (fields) => {
      const response = await answer(fields);

      expect(response.headers.get("Location")).toBe("/early-access?status=wrong");
      expect(response.headers.get("Set-Cookie")).toBeNull();
    },
  );

  it("can't unlock without secrets on the server", async () => {
    const response = await answer({ code: "orange-kettlebell-42" }, null);

    expect(response.headers.get("Location")).toBe("/early-access?status=unavailable");
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("locks again by clearing the cookie", async () => {
    const response = await answer({ intent: "lock" });

    expect(response.headers.get("Location")).toBe("/early-access?status=locked");
    expect(response.headers.get("Set-Cookie")).toBe(
      `${EARLY_ACCESS_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
    );
  });

  it("treats a body that isn't a form as a wrong code", async () => {
    const response = await earlyAccessPostResponse(
      new Request("https://marvetta.com/early-access", { body: "{}", method: "POST" }),
      { now: () => NOW, secrets },
    );

    expect(response.headers.get("Location")).toBe("/early-access?status=wrong");
  });

  it("is never cached", async () => {
    expect((await answer({ code: "nope" })).headers.get("Cache-Control")).toBe("no-store");
  });
});
