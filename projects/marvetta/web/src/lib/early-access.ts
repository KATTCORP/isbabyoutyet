/**
 * `POST /early-access`: the unlock form and the "lock again" button. A right
 * code sets the signed cookie (`early-access-token.ts`) and lands on
 * `?status=unlocked`; a wrong one on `?status=wrong`. The code only ever
 * travels in the POST body.
 */
import {
  EARLY_ACCESS_COOKIE,
  EARLY_ACCESS_MAX_AGE_SECONDS,
  isInviteCode,
  signEarlyAccessToken,
} from "@/lib/early-access-token";
import type { EarlyAccessSecrets } from "@/lib/early-access-token";
import { z } from "zod";

export const EARLY_ACCESS_STATUSES = ["unlocked", "wrong", "unavailable", "locked"] as const;

export type EarlyAccessStatus = (typeof EARLY_ACCESS_STATUSES)[number];

/** A posted code; one longer than any real code is wrong without hashing it. */
const PostedCode = z.string().max(200);

function cookie(value: string, maxAge: number) {
  return `${EARLY_ACCESS_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function seeOther(status: EarlyAccessStatus, setCookie: string | null) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    Location: `/early-access?status=${status}`,
  });
  if (setCookie) {
    headers.set("Set-Cookie", setCookie);
  }
  return new Response(null, { headers, status: 303 });
}

/**
 * Answers the posted form: `intent=lock` clears the cookie; otherwise `code`
 * is checked against the invite code in constant time. Without secrets on
 * the server nobody can unlock.
 */
export async function earlyAccessPostResponse(
  request: Request,
  opts: { now: () => number; secrets: EarlyAccessSecrets | null },
) {
  const form = await request.formData().catch(() => new FormData());
  if (form.get("intent") === "lock") {
    return seeOther("locked", cookie("", 0));
  }
  if (!opts.secrets) {
    return seeOther("unavailable", null);
  }
  const code = PostedCode.safeParse(form.get("code"));
  if (!code.success || !(await isInviteCode(code.data, opts.secrets))) {
    return seeOther("wrong", null);
  }
  const token = await signEarlyAccessToken({ nowMs: opts.now(), secrets: opts.secrets });
  return seeOther("unlocked", cookie(token, EARLY_ACCESS_MAX_AGE_SECONDS));
}
