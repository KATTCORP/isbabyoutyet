import {
  sentryGlobalFunctionMiddleware,
  sentryGlobalRequestMiddleware,
} from "@sentry/tanstackstart-react";
import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";

import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexHttpClient } from "convex/browser";

import { applyLaunchGate, earlyAccessSecretsFrom, isLaunchGateOn } from "@/lib/launch-gate";
import { cachedLiveStudioLookup } from "@/lib/live-studio-lookup";

/** Asks Convex whether a studio is live, for the gate; cached per server instance. */
const isLiveStudio = cachedLiveStudioLookup({
  lookup: async (address) => {
    const convex = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
    return address.kind === "slug"
      ? await convex.query(api.liveStudios.bySlug, { slug: address.slug })
      : await convex.query(api.liveStudios.byBookingToken, { token: address.token });
  },
  now: () => Date.now(),
});

/** The launch gate (`lib/launch-gate.ts`), read from the server's env on every request. */
const launchGateMiddleware = createMiddleware().server(
  async (ctx) =>
    await applyLaunchGate(ctx.request, {
      gate: {
        enabled: isLaunchGateOn({ dev: import.meta.env.DEV, env: process.env }),
        isLiveStudio,
        now: () => Date.now(),
        secrets: earlyAccessSecretsFrom(process.env),
      },
      next: async (launch) => await ctx.next({ context: { launch } }),
    }),
);

export const startInstance = createStart(() => {
  return {
    functionMiddleware: [sentryGlobalFunctionMiddleware],
    requestMiddleware: [
      sentryGlobalRequestMiddleware,
      // Server functions are same-origin RPC; refuse cross-site calls.
      createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" }),
      launchGateMiddleware,
    ],
  };
});
