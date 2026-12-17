#!/usr/bin/env tsx
/**
 * `pnpm setup:log-stream --deployment-url https://<name>.<region>.convex.cloud`:
 * makes sure the production backend reports its failures to Sentry and
 * streams its console lines to the site's `/api/logs/convex`, which forwards
 * them to Sentry Logs ([Sentry](../README.md#sentry)). Safe to run again.
 *
 * With `CONVEX_DEPLOY_KEY` (production's), `VERCEL_TOKEN`, `VERCEL_TEAM_ID`
 * and `VERCEL_PROJECT_ID` set (and `SENTRY_DSN`, the web app's
 * `VITE_SENTRY_DSN`, if Convex doesn't report exceptions yet), it turns on
 * Convex's Sentry integration if it is off, creates or updates the webhook
 * log stream, and stores the stream's secret, which Convex makes, as
 * `CONVEX_LOG_STREAM_SECRET` (Sensitive) for Vercel Production. Redeploy
 * production afterwards so the endpoint reads it.
 */
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { setupConvexLogStream } from "@workspace/convex-cli";
import { Effect, Layer } from "effect";
import { Command, Flag } from "effect/cli";
import { FetchHttpClient } from "effect/http";

/** The web route that forwards the stream (`web/src/routes/api/logs/convex.ts`). */
export const LOG_STREAM_ENDPOINT = "https://isbabyoutyet.com/api/logs/convex";

const isCli = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (isCli) {
  Command.make(
    "setup-log-stream",
    {
      deploymentUrl: Flag.String("deployment-url").pipe(
        Flag.withDescription(
          "The production deployment's URL, https://<name>.<region>.convex.cloud (the one CONVEX_DEPLOY_KEY is for)",
        ),
      ),
    },
    (flags) =>
      setupConvexLogStream({
        deploymentUrl: flags.deploymentUrl,
        endpoint: LOG_STREAM_ENDPOINT,
        target: "production",
      }),
  ).pipe(
    Command.run({ version: "0.0.0" }),
    Effect.provide(Layer.mergeAll(FetchHttpClient.layer, NodeServices.layer)),
    NodeRuntime.runMain,
  );
}
