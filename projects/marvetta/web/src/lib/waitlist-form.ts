/**
 * The waitlist form, on the coming-soon page and the marketing landing (both
 * `/`) and on `/invite`, posted to the page it is on. Without JavaScript the
 * browser posts it and follows a 303 back to `<page>?waitlist=<status>#waitlist`;
 * with JavaScript the page posts the same form with `fetch` and gets the
 * status as JSON, so nothing reloads.
 */
import type { api } from "@marvetta/backend/convex/_generated/api";
import type { WaitlistErrorData, WaitlistJoinResult } from "@marvetta/backend/convex/waitlist";
import { normalizeWaitlistEntry, WAITLIST_ROLES } from "@marvetta/backend/src/waitlist";
import type { WaitlistInput } from "@marvetta/backend/src/waitlist";
import type { FunctionArgs } from "convex/server";
import { ConvexError } from "convex/values";
import { z } from "zod";

import { lenient } from "@/lib/search-params";
import type { Locale } from "@/paraglide/runtime";

/** What the form shows after a submit: the join result, or what went wrong. */
export const WAITLIST_STATUSES = [
  "joined",
  "alreadyJoined",
  "invalidEmail",
  "invalidCity",
  "failed",
] as const;

export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

/** The `waitlist.join` arguments; a seam so tests needn't reach Convex. */
type WaitlistJoinArgs = FunctionArgs<typeof api.waitlist.join>;

export type JoinWaitlist = (args: WaitlistJoinArgs) => Promise<WaitlistJoinResult>;

/** Sent by the enhanced form, so the server answers JSON instead of redirecting. */
export const ENHANCED_SUBMIT_HEADER = "x-marvetta-enhanced";

/** The posted fields: missing ones read as empty, an unknown role as none. */
const WaitlistFormFields = z.object({
  city: z.string().default(""),
  email: z.string().default(""),
  role: lenient(z.enum(WAITLIST_ROLES)),
  website: z.string().default(""),
});

/** What `waitlist.join` throws for a field it refuses (`WaitlistErrorData`). */
const RefusedField = z.object({
  code: z.literal("INVALID_INPUT"),
  field: z.enum(["city", "email"]),
}) satisfies z.ZodType<WaitlistErrorData>;

/**
 * Checks the posted form, then joins through `join`. Input the backend would
 * refuse never leaves the server; a filled-in honeypot is answered `joined`
 * without storing anything.
 *
 * @internal exported for tests
 */
export async function submitWaitlist(
  form: FormData,
  opts: { join: JoinWaitlist; locale: Locale },
): Promise<WaitlistStatus> {
  const parsed = WaitlistFormFields.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) {
    // A file where text belongs: not something the form sends.
    return "invalidEmail";
  }
  const fields = parsed.data;
  const input: WaitlistInput = { city: fields.city, email: fields.email, website: fields.website };
  const normalized = normalizeWaitlistEntry(input);
  if (normalized.kind === "bot") {
    return "joined";
  }
  if (normalized.kind === "invalid") {
    return normalized.field === "email" ? "invalidEmail" : "invalidCity";
  }
  try {
    return await opts.join({ ...input, locale: opts.locale, role: fields.role ?? "client" });
  } catch (error) {
    const refused = RefusedField.safeParse(error instanceof ConvexError ? error.data : null);
    if (refused.success) {
      return refused.data.field === "email" ? "invalidEmail" : "invalidCity";
    }
    return "failed";
  }
}

/** Where a form post lands: back on the form, scrolled to it. */
function waitlistRedirectUrl(status: WaitlistStatus, path: WaitlistPath) {
  return `${path}?waitlist=${status}#waitlist`;
}

/** The pages with the waitlist form; each takes its own posts. */
export type WaitlistPath = "/" | "/invite";

/**
 * The response to a waitlist post on `path`: JSON for the enhanced form,
 * otherwise a 303 back to the form there, so a reload doesn't post again.
 */
export async function waitlistPostResponse(
  request: Request,
  opts: { join: JoinWaitlist; locale: Locale; path: WaitlistPath },
) {
  const form = await request.formData().catch(() => new FormData());
  const status = await submitWaitlist(form, opts);
  if (request.headers.get(ENHANCED_SUBMIT_HEADER) === "1") {
    return Response.json({ status });
  }
  return new Response(null, {
    headers: { "Cache-Control": "no-store", Location: waitlistRedirectUrl(status, opts.path) },
    status: 303,
  });
}

/** The JSON the enhanced form gets back. */
const WaitlistPostAnswer = z.object({ status: z.enum(WAITLIST_STATUSES) });

/**
 * Posts the form from the browser (`fetch` stands in for tests). Anything
 * but a status from the server, a dropped connection included, is `failed`.
 */
export async function postWaitlist(
  form: FormData,
  post: (init: RequestInit) => Promise<Response>,
): Promise<WaitlistStatus> {
  try {
    const response = await post({
      body: form,
      headers: { Accept: "application/json", [ENHANCED_SUBMIT_HEADER]: "1" },
      method: "POST",
    });
    const answer = WaitlistPostAnswer.safeParse(await response.json());
    return answer.success ? answer.data.status : "failed";
  } catch {
    return "failed";
  }
}
