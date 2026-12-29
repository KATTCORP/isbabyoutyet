import { httpRouter } from "convex/server";
import { CLIENT_IP_HEADER, readClientIp } from "../src/clientIp";
import { env } from "./_generated/server";
import { authComponent, createAuth } from "./auth";

const http = httpRouter();

/**
 * `request` as if from the visitor, when the web app names the visitor's
 * address (`src/clientIp.ts`): Better Auth reads `X-Forwarded-For`, which
 * Convex sets to its caller's.
 */
async function fromClientIp(request: Request) {
  const header = request.headers.get(CLIENT_IP_HEADER);
  if (header === null) {
    return request;
  }
  const ip = await readClientIp({ header, secret: env.BETTER_AUTH_SECRET ?? "" });
  if (ip === null) {
    console.error(
      `auth.client_ip_not_verified: ${CLIENT_IP_HEADER} is not signed with this deployment's secret. If the web app sent it, all its visitors share one login limit.`,
    );
    return request;
  }
  const headers = new Headers(request.headers);
  headers.set("X-Forwarded-For", ip);
  return new Request(request, { headers });
}

authComponent.registerRoutes(http, (ctx) => {
  const auth = createAuth(ctx);
  return { ...auth, handler: async (request) => await auth.handler(await fromClientIp(request)) };
});

export default http;
