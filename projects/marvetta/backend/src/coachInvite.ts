/**
 * Coach sign-up is invite-only. The web app sends the code the coach typed in
 * the `/sign-up/email` request body under this key; `convex/coachInvite.ts`
 * checks it against the deployment's `COACH_INVITE_CODE`.
 */
export const INVITE_CODE_FIELD = "inviteCode";

/**
 * Better Auth error code for every rejected sign-up attempt: a missing code,
 * a wrong one, and sign-up closed because `COACH_INVITE_CODE` is unset all
 * look the same to the caller.
 */
export const INVALID_INVITE_CODE = "INVALID_INVITE_CODE";
