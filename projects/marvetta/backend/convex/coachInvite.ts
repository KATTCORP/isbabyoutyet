import { APIError, createAuthMiddleware } from "better-auth/api";
import { isJsonObjectValue, parseOptionalString } from "@workspace/runtime/json";
import { env } from "./_generated/server";
import { INVALID_INVITE_CODE, INVITE_CODE_FIELD } from "../src/coachInvite";

async function sha256(value: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/**
 * Whether `given` is the deployment's invite code. Both sides are hashed
 * first, so the comparison always walks 32 bytes and takes as long for a
 * wrong code of any length as for the right one. An unset or blank
 * `expected` matches nothing: sign-up fails closed.
 */
export async function inviteCodeMatches(opts: {
  expected: string | undefined;
  given: string | null;
}) {
  const expected = opts.expected?.trim() ?? "";
  if (expected.length === 0 || opts.given === null) {
    return false;
  }
  const [givenHash, expectedHash] = await Promise.all([
    sha256(opts.given.trim()),
    sha256(expected),
  ]);
  let difference = 0;
  for (const [index, byte] of givenHash.entries()) {
    difference |= byte ^ (expectedHash[index] ?? 0);
  }
  return difference === 0;
}

/** The invite code a sign-up request carries in its body, if any. */
function inviteCodeFromBody<TBody>(body: TBody) {
  if (!isJsonObjectValue(body) || !(INVITE_CODE_FIELD in body)) {
    return null;
  }
  return parseOptionalString(body[INVITE_CODE_FIELD]);
}

/**
 * Better Auth `hooks.before`: rejects `/sign-up/email` unless the body's
 * invite code matches `COACH_INVITE_CODE`, before the endpoint creates
 * anything. Every rejection is the same 403, so a caller can't tell a wrong
 * code from closed sign-up. Better Auth's built-in rate limit (3 sign-up
 * attempts per 10s per IP) caps guessing.
 */
export const requireCoachInvite = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/sign-up/email") {
    return;
  }
  const matches = await inviteCodeMatches({
    expected: env.COACH_INVITE_CODE,
    given: inviteCodeFromBody(ctx.body),
  });
  if (!matches) {
    throw APIError.from("FORBIDDEN", {
      code: INVALID_INVITE_CODE,
      message: "Sign-up needs a valid invite code.",
    });
  }
});
