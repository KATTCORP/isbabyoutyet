import type { BetterAuthPlugin } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { isJsonObjectValue } from "@workspace/runtime/json";
import { CONVEX_TOKEN_RESPONSE_KEY } from "../src/convexToken";

/**
 * The `Cookie` header a browser would send back after a response with these
 * `Set-Cookie` headers: each cookie's `name=value`, without its attributes.
 * Cookies the response expires (an empty value) are left out.
 */
export function cookieHeaderFromSetCookie(headers: Headers | undefined) {
  const cookies = (headers?.getSetCookie() ?? [])
    .map((setCookie) => setCookie.split(";", 1)[0]?.trim() ?? "")
    .filter((pair) => pair.includes("=") && !pair.endsWith("="));
  return cookies.length > 0 ? cookies.join("; ") : null;
}

/**
 * Better Auth plugin: after email sign-in / sign-up, put a Convex JWT for the
 * new session in the JSON body as `convexToken`.
 *
 * Without this the browser needs two more sequential round trips before it can
 * authenticate Convex (`/get-session` so the provider notices the session, then
 * `/convex/token` to mint the JWT). The Convex plugin no longer signs a JWT on
 * sign-in itself (a later plugin's hook could still cancel the new session), so
 * this asks its `/convex/token` endpoint with the session cookie the response
 * sets. Must be listed AFTER every other plugin: after-hooks run in plugin
 * order, and by then the session is final.
 */
export function convexTokenInAuthResponse(opts: {
  /**
   * `auth.api.getConvexToken` with these headers: the token. It throws (401)
   * when the cookies carry no session, which is logged as an error: a future
   * plugin that sets a cookie on a sign-in response without a session would
   * log one on every such sign-in.
   */
  mintToken: (headers: Headers) => Promise<string | null>;
}) {
  return {
    hooks: {
      after: [
        {
          handler: createAuthMiddleware(async (ctx) => {
            const returned = ctx.context.returned;
            const cookie = cookieHeaderFromSetCookie(ctx.context.responseHeaders);
            if (cookie === null || !isJsonObjectValue(returned)) {
              return;
            }
            let token: string | null = null;
            try {
              token = await opts.mintToken(new Headers({ cookie }));
            } catch (error) {
              // Only the error's name and message, as its other fields could
              // echo these headers, and with every cookie value and the session
              // token taken out: a Convex validation error quotes its arguments.
              const secrets = [
                ...cookie.split("; ").map((pair) => pair.slice(pair.indexOf("=") + 1)),
                ctx.context.newSession?.session.token ?? "",
              ]
                .filter((secret) => secret.length > 0)
                .toSorted((a, b) => b.length - a.length);
              const message =
                error instanceof Error ? `${error.name}: ${error.message}` : String(error);
              console.error(
                "convex-token-in-auth-response: minting the Convex token failed; the client fetches it from /convex/token instead.",
                secrets.reduce(
                  (redacted, secret) => redacted.replaceAll(secret, "[redacted]"),
                  message,
                ),
              );
            }
            if (token === null) {
              return;
            }
            return ctx.json({ ...returned, [CONVEX_TOKEN_RESPONSE_KEY]: token });
          }),
          matcher: (ctx) => ctx.path === "/sign-in/email" || ctx.path === "/sign-up/email",
        },
      ],
    },
    id: "convex-token-in-auth-response",
  } satisfies BetterAuthPlugin;
}
