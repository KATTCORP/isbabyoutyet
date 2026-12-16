import {
  sentryGlobalFunctionMiddleware,
  sentryGlobalRequestMiddleware,
} from "@sentry/tanstackstart-react";
import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";

import { applyLaunchGate, earlyAccessSecretsFrom, isLaunchGateOn } from "@/lib/launch-gate";

/** The launch gate (`lib/launch-gate.ts`), read from the server's env on every request. */
const launchGateMiddleware = createMiddleware().server(
  async (ctx) =>
    await applyLaunchGate(ctx.request, {
      gate: {
        enabled: isLaunchGateOn({ dev: import.meta.env.DEV, env: process.env }),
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
