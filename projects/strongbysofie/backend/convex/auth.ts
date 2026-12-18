import { betterAuth } from "better-auth/minimal";
import { createAuthMiddleware } from "better-auth/api";
import { createClient } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { requireActionCtx } from "@convex-dev/better-auth/utils";
import authConfig from "./auth.config";
import { convexTokenInAuthResponse } from "./authConvexToken";
import { sendPasswordResetEmail } from "./authEmail";
import { components, internal } from "./_generated/api";
import { env } from "./_generated/server";
import type { GenericCtx } from "@convex-dev/better-auth";
import type { DataModel } from "./_generated/dataModel";
import { TIME_ZONE_HINT_HEADER } from "../src/timeZone";
import { isJsonObjectValue, parseOptionalString } from "@workspace/runtime/json";

// The component client has methods needed for integrating Convex with Better Auth,
// as well as helper methods for general use.
export const authComponent = createClient<DataModel>(components.betterAuth);

export function resolveAuthBaseUrl(siteUrl: string | undefined, convexSiteUrl: string) {
  return siteUrl ?? convexSiteUrl;
}

/**
 * Better Auth only invokes this from the HTTP action that serves
 * `/api/auth/*`. `requireActionCtx` rejects query/mutation contexts.
 */
export async function sendAuthResetPassword(
  ctx: GenericCtx<DataModel>,
  data: { url: string; user: { email: string; id: string } },
) {
  const actionCtx = requireActionCtx(ctx);
  const locale = await actionCtx.runQuery(internal.profile.localeForAuthUser, {
    userId: data.user.id,
  });
  await sendPasswordResetEmail({
    deps: null,
    locale,
    recipient: data.user.email,
    resetUrl: data.url,
  });
}

/**
 * Better Auth `onPasswordReset` hook. Completing forgot-password proves
 * inbox access, so mark the address verified. Logged-in change-password
 * does not call this.
 */
export async function markEmailVerifiedAfterPasswordReset(
  ctx: GenericCtx<DataModel>,
  userId: string,
) {
  await requireAuthMutationCtx(ctx).runMutation(components.betterAuth.adapter.updateOne, {
    input: {
      model: "user",
      update: {
        emailVerified: true,
        updatedAt: Date.now(),
      },
      where: [{ field: "_id", value: userId }],
    },
  });
}

/**
 * Better Auth `onPasswordReset` hook, beside `revokeSessionsOnPasswordReset`:
 * a reset also revokes the account's MCP API keys (`mcpTokens.ts`). Someone
 * who was signed in as an admin could have made a key that never expires,
 * and taking the account back must cut that off too. The admin makes new
 * keys at `/admin/advanced/api-keys` afterwards. A signed-in `/change-password` does
 * the same (see `hooks` below). Convex JWTs already signed for a deleted
 * session can't make new keys: `adminAccess.ts` checks the session.
 */
async function revokeApiKeysAfterPasswordReset(ctx: GenericCtx<DataModel>, userId: string) {
  await requireAuthMutationCtx(ctx).runMutation(internal.mcpTokens.revokeAllForAuthUser, {
    userId,
  });
}

function requireAuthMutationCtx(ctx: GenericCtx<DataModel>) {
  if (!("runMutation" in ctx)) {
    throw new Error("Auth hooks require a context that can run mutations");
  }
  return ctx;
}

/** The Better Auth user id in a sign-up / sign-in response, read in an after hook. */
function authUserIdFromReturned<TReturned>(returned: TReturned) {
  if (!isJsonObjectValue(returned) || !("user" in returned)) {
    return null;
  }
  const user = returned.user;
  if (!isJsonObjectValue(user) || !("id" in user)) {
    return null;
  }
  return parseOptionalString(user.id);
}

export const createAuth = (convexCtx: GenericCtx<DataModel>) => {
  const auth = betterAuth({
    // A fresh preview serves functions before configureVercel.ts sets its
    // branch URL. The Convex site URL is a safe bootstrap origin;
    // subsequent requests use the synced web preview URL.
    baseURL: resolveAuthBaseUrl(env.SITE_URL, env.CONVEX_SITE_URL),
    database: authComponent.adapter(convexCtx),
    emailAndPassword: {
      enabled: true,
      onPasswordReset: async (data) => {
        await markEmailVerifiedAfterPasswordReset(convexCtx, data.user.id);
        await revokeApiKeysAfterPasswordReset(convexCtx, data.user.id);
      },
      requireEmailVerification: false,
      resetPasswordTokenExpiresIn: 60 * 30,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async (data) => {
        await sendAuthResetPassword(convexCtx, data);
      },
    },
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        if (
          ctx.path !== "/change-password" &&
          ctx.path !== "/sign-up/email" &&
          ctx.path !== "/sign-in/email"
        ) {
          return;
        }
        const userId = authUserIdFromReturned(ctx.context.returned);
        if (userId === null) {
          return;
        }
        // A password change takes the account back like a reset does: the
        // other sessions are gone (`before`), and so are the API keys.
        if (ctx.path === "/change-password") {
          await revokeApiKeysAfterPasswordReset(convexCtx, userId);
          return;
        }
        const headers = ctx.headers ?? ctx.request?.headers ?? null;
        await requireAuthMutationCtx(convexCtx).runMutation(
          internal.profileBootstrap.ensureUserProfileForAuthUserMutation,
          {
            localeHint: headers?.get("accept-language") ?? null,
            timeZoneHint: headers?.get(TIME_ZONE_HINT_HEADER) ?? null,
            userId,
          },
        );
      }),
      // A password change always signs every other session out, whatever
      // the request asked: like a reset, it is how someone takes the
      // account back. Better Auth then replaces the caller's own session
      // too (a new one, in a new cookie), so the Convex JWT the caller holds
      // names a deleted session and admin functions refuse it
      // (`adminAccess.ts`) until a new token is fetched. Nothing in the web
      // app changes passwords today; a form that does must fetch a new
      // Convex token afterwards.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password") {
          return;
        }
        return { context: { body: { ...ctx.body, revokeOtherSessions: true } } };
      }),
    },
    plugins: [
      // The Convex plugin is required for Convex compatibility
      convex({ authConfig }),
      // Order matters: last, so the session it signs a JWT for is final
      // (authConvexToken.test.ts checks it).
      convexTokenInAuthResponse({
        mintToken: async (headers): Promise<string | null> =>
          (await auth.api.getConvexToken({ headers })).token,
      }),
    ],
    // Convex better-auth already exposes a rateLimit table; enable it on
    // preview too (Better Auth defaults to production-only). Its built-ins cap
    // sign-up and sign-in at 3 requests / 10s per IP, and password-reset
    // requests at 3 / 60s.
    rateLimit: {
      // The Convex backend itself fetches these to verify every JWT, all from
      // one IP, so they would share one `rateLimit` row. Concurrent fetches
      // (e.g. after a deploy clears Convex's JWKS cache) then conflict on it
      // until one fails, the endpoint returns 500, and every signed-in
      // request fails with `InvalidAuthHeader` (seen on Is Baby Out Yet?).
      // Both are public and read-only.
      customRules: {
        "/convex/.well-known/openid-configuration": false,
        "/convex/jwks": false,
      },
      enabled: true,
      storage: "database",
    },
    user: {
      changeEmail: {
        enabled: false,
      },
    },
  });
  return auth;
};
