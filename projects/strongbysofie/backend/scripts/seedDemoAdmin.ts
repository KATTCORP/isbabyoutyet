#!/usr/bin/env tsx
/**
 * The demo admin's password is random, and the login form fills it in, so
 * nobody needs to know it. The web build reads it as `VITE_DEMO_PASSWORD`
 * and `seed:seedDemoAdmin` gets it as its argument:
 *
 * - On a Vercel preview, `deploy:vercel` makes a new one every deploy and
 *   writes it to the web build's `.env.production.local`, and
 *   `configure:vercel` reads it back from there to seed.
 * - Locally, `pnpm seed:demo-admin` (this file, run by `pnpm seed` and
 *   `pnpm setup-dev`) makes one once, keeps it in `web/.env.local`, and
 *   seeds with it.
 *
 * Production has none: its build gets no `VITE_DEMO_PASSWORD` and its
 * backend is never seeded.
 */
import { randomBytes } from "node:crypto";
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { ConvexCli, runFunction } from "@workspace/convex-cli";
import { Config, ConfigProvider, Console, Effect, FileSystem, Layer, Option, Schema } from "effect";

const convexPackageDir = path.resolve(import.meta.dirname, "..");

/** The web build's variable that carries the demo admin's password. */
export const DEMO_PASSWORD_VAR = "VITE_DEMO_PASSWORD";

/** 18 random bytes as 24 URL-safe characters, so a `.env` file needs no quotes. */
export function newDemoPassword() {
  return randomBytes(18).toString("base64url");
}

/**
 * `seed:seedDemoAdmin`, which creates the demo admin once and keeps it an
 * admin that signs in with `password`.
 */
export const seedDemoAdmin = Effect.fn("seedDemoAdmin")(function* (password: string) {
  const seeded = yield* runFunction({
    args: { password },
    functionName: "seed:seedDemoAdmin",
    returns: Schema.Struct({ created: Schema.Boolean, email: Schema.String }),
  });
  yield* Console.log(
    seeded.created
      ? `Created the demo admin ${seeded.email}`
      : `Demo admin ${seeded.email} already exists — made sure it is an admin with the demo password`,
  );
});

/** @internal Exported for tests. */
export const webLocalEnvFile = path.resolve(convexPackageDir, "../web/.env.local");

/**
 * The local demo password in `web/.env.local`, made and added there the
 * first time. A missing file is first copied from `.env.example`, as the
 * web app's `pnpm setup-dev` would, so its `predev` doesn't skip the rest.
 *
 * @internal Exported for tests.
 */
export const localDemoPassword = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  if (!(yield* fs.exists(webLocalEnvFile))) {
    yield* fs.copyFile(path.resolve(webLocalEnvFile, "../.env.example"), webLocalEnvFile);
  }
  const contents = yield* fs.readFileString(webLocalEnvFile);
  const saved = yield* Config.option(Config.NonEmptyString(DEMO_PASSWORD_VAR)).parse(
    ConfigProvider.fromDotEnvContents(contents),
  );
  if (Option.isSome(saved)) {
    return saved.value;
  }
  const password = newDemoPassword();
  const separator = contents === "" || contents.endsWith("\n") ? "" : "\n";
  yield* fs.writeFileString(
    webLocalEnvFile,
    `${contents}${separator}${DEMO_PASSWORD_VAR}=${password}\n`,
  );
  yield* Console.log(`Added a new demo admin password to ${webLocalEnvFile}`);
  return password;
});

const isCli = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (isCli) {
  localDemoPassword.pipe(
    Effect.flatMap(seedDemoAdmin),
    Effect.provide(
      ConvexCli.layer({ cwd: convexPackageDir }).pipe(Layer.provideMerge(NodeServices.layer)),
    ),
    NodeRuntime.runMain,
  );
}
