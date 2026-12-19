// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { ConvexCliError, ConvexSchemaValidationError } from "@workspace/convex-cli";
import type { ConvexCliCall } from "@workspace/convex-cli/testing";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import { ConfigProvider, Effect, FileSystem, Layer, Result } from "effect";
import { DEV_PERSONAL_DATA_KEY } from "../src/personalDataCrypto";
import { MERGE_QUEUE_PLACEHOLDER_CONVEX_URL } from "../src/previewDeploy";
import { LIVE_PREVIEW_BRANCH } from "../src/site";
import { deployVercel, webEnvFile } from "./deployVercel";
import { PersonalDataKeyError } from "./vercelEnv";

const CONVEX_URL = "https://happy-otter-123.eu-west-1.convex.cloud";

/** Base64 of 32 bytes: what `openssl rand -base64 32` gives. */
const PRODUCTION_KEY = btoa("p".repeat(32));

const sharedEnv = {
  BETTER_AUTH_SECRET: "auth-secret-value",
  CONVEX_DEPLOY_KEY: "prod:happy-otter-123|deploy-key-value",
  EMAIL_FROM: "hello@example.com",
  RESEND_API_KEY: "resend-secret-value",
  VERCEL_BRANCH_URL: "strongbysofie-git-main.vercel.app",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
} satisfies Record<string, string>;

const productionEnv = {
  ...sharedEnv,
  PERSONAL_DATA_KEY: PRODUCTION_KEY,
} satisfies Record<string, string>;

/** No `PERSONAL_DATA_KEY`: a preview falls back to the development key. */
const previewEnv = {
  ...sharedEnv,
  VERCEL_BRANCH_URL: "strongbysofie-git-feat-demo.vercel.app",
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "feat/demo",
} satisfies Record<string, string>;

function cliFailure(stderr: string) {
  return new ConvexCliError({ command: "deploy", exitCode: 1, stderr, stdout: "" });
}

const START_PUSH_408 = cliFailure(
  "✖ Error fetching POST  https://happy-otter-123.convex.cloud/api/deploy2/start_push 408 Request Timeout",
);

const SCHEMA_REJECTED = cliFailure(
  '✖ Schema validation failed.\nDocument with ID "j57…" in table "userProfiles" does not match the schema',
);

/** Answers every `convex deploy` with `deploy()`; any other subcommand is a bug. */
function fakeConvex(deploy: () => Effect.Effect<string, ConvexCliError>) {
  return fakeConvexCli((call: ConvexCliCall) =>
    call.args[0] === "deploy" ? deploy() : Effect.die(`unexpected convex ${call.args.join(" ")}`),
  );
}

type Deploy = {
  /** `deployVercel` against the fakes. */
  run: Effect.Effect<void, Effect.Error<typeof deployVercel>>;
  /** Every file `run` wrote, by path. */
  written: Map<string, string>;
};

function deployWith(services: {
  convex: ReturnType<typeof fakeConvex>;
  env: Record<string, string>;
}): Deploy {
  const written = new Map<string, string>();
  const run = deployVercel.pipe(
    Effect.provide(
      Layer.mergeAll(
        services.convex.layer,
        FileSystem.layerNoop({
          writeFileString: (path, data) => Effect.sync(() => void written.set(path, data)),
        }),
        ConfigProvider.layer(ConfigProvider.fromUnknown(services.env)),
      ),
    ),
  );
  return { run, written };
}

/** The flags each `convex deploy` got after the `--cmd` that prints the URL. */
function deployFlags(convex: ReturnType<typeof fakeConvex>) {
  return convex.calls.map((call) => call.args.slice(5));
}

describe("deployVercel", () => {
  it.effect("production: deploys and hands the URLs to the web build, without the demo login", () =>
    Effect.gen(function* () {
      const convex = fakeConvex(() => Effect.succeed(`${CONVEX_URL}\n`));
      const deploy = deployWith({ convex, env: productionEnv });

      yield* deploy.run;

      expect(convex.calls[0]?.args.slice(4)).toStrictEqual(["printenv CONVEX_DEPLOY_URL"]);
      expect(deployFlags(convex)).toStrictEqual([[]]);
      expect(deploy.written).toStrictEqual(
        new Map([
          [
            webEnvFile,
            [
              "VITE_CONVEX_SITE_URL=https://happy-otter-123.eu-west-1.convex.site",
              `VITE_CONVEX_URL=${CONVEX_URL}`,
              "VITE_HAS_DEMO_LOGIN=false",
              "VITE_SITE_URL=https://strongbysofie.se",
              "",
            ].join("\n"),
          ],
        ]),
      );
    }),
  );

  it("writes the env file `vite build` loads in the web package", () => {
    expect(webEnvFile).toMatch(/projects\/strongbysofie\/web\/\.env\.production\.local$/);
  });

  it.effect("new preview: retries a start_push 408 without a wipe", () =>
    Effect.gen(function* () {
      let deploys = 0;
      const convex = fakeConvex(() =>
        deploys++ === 0 ? Effect.fail(START_PUSH_408) : Effect.succeed(CONVEX_URL),
      );
      const deploy = deployWith({ convex, env: previewEnv });

      yield* deploy.run;

      expect(deployFlags(convex)).toStrictEqual([
        ["--preview-name", "feat/demo"],
        ["--preview-name", "feat/demo"],
      ]);
      expect(deploy.written.get(webEnvFile)).toContain(
        "VITE_CONVEX_SITE_URL=https://happy-otter-123.eu-west-1.convex.site\n",
      );
      expect(deploy.written.get(webEnvFile)).toContain(`VITE_CONVEX_URL=${CONVEX_URL}\n`);
      expect(deploy.written.get(webEnvFile)).toContain(
        "VITE_SITE_URL=https://strongbysofie-git-feat-demo.vercel.app\n",
      );
    }),
  );

  it.effect("live preview: builds for its own domain, not its branch URL", () =>
    Effect.gen(function* () {
      const convex = fakeConvex(() => Effect.succeed(`${CONVEX_URL}\n`));
      const deploy = deployWith({
        convex,
        env: {
          ...previewEnv,
          VERCEL_BRANCH_URL:
            "strongbysofie-git-preview-strongbysofie-alex-katts-projects.vercel.app",
          VERCEL_GIT_COMMIT_REF: LIVE_PREVIEW_BRANCH,
        },
      });

      yield* deploy.run;

      expect(deployFlags(convex)).toStrictEqual([["--preview-name", "preview/strongbysofie"]]);
      expect(deploy.written.get(webEnvFile)).toContain(
        "VITE_SITE_URL=https://test.strongbysofie.se\n",
      );
    }),
  );

  it.effect(
    "preview: turns on the demo login its seeded backend has, with a new random password each deploy",
    () =>
      Effect.gen(function* () {
        const convex = fakeConvex(() => Effect.succeed(`${CONVEX_URL}\n`));
        const first = deployWith({ convex, env: previewEnv });
        const second = deployWith({ convex, env: previewEnv });

        yield* first.run;
        yield* second.run;

        const passwords = [first, second].map(
          (deploy) => deploy.written.get(webEnvFile)?.match(/^VITE_DEMO_PASSWORD=(.*)$/m)?.[1],
        );
        expect(first.written.get(webEnvFile)).toContain("VITE_HAS_DEMO_LOGIN=true\n");
        for (const password of passwords) {
          expect(password).toMatch(/^[\w-]{24}$/);
        }
        expect(passwords[0]).not.toBe(passwords[1]);
      }),
  );

  it.effect("preview: deploys without a Resend key, which only production needs", () =>
    Effect.gen(function* () {
      const convex = fakeConvex(() => Effect.succeed(`${CONVEX_URL}\n`));
      const { RESEND_API_KEY: _key, ...withoutKey } = previewEnv;
      const deploy = deployWith({ convex, env: withoutKey });

      yield* deploy.run;

      expect(deploy.written.get(webEnvFile)).toContain(`VITE_CONVEX_URL=${CONVEX_URL}\n`);
    }),
  );

  it.effect("rejected schema: recreates the preview", () =>
    Effect.gen(function* () {
      let deploys = 0;
      const convex = fakeConvex(() =>
        deploys++ === 0 ? Effect.fail(SCHEMA_REJECTED) : Effect.succeed(`${CONVEX_URL}\n`),
      );

      yield* deployWith({ convex, env: previewEnv }).run;

      expect(deployFlags(convex)).toStrictEqual([
        ["--preview-name", "feat/demo"],
        ["--preview-create", "feat/demo"],
      ]);
    }),
  );

  it.effect("a recreated preview that times out is retried without a second wipe", () =>
    Effect.gen(function* () {
      const replies = [Effect.fail(SCHEMA_REJECTED), Effect.fail(START_PUSH_408)];
      const convex = fakeConvex(() => replies.shift() ?? Effect.succeed(`${CONVEX_URL}\n`));

      yield* deployWith({ convex, env: previewEnv }).run;

      expect(deployFlags(convex)).toStrictEqual([
        ["--preview-name", "feat/demo"],
        ["--preview-create", "feat/demo"],
        ["--preview-name", "feat/demo"],
      ]);
    }),
  );

  it.effect("production never wipes: a rejected schema fails the build", () =>
    Effect.gen(function* () {
      const convex = fakeConvex(() => Effect.fail(SCHEMA_REJECTED));
      const deploy = deployWith({ convex, env: productionEnv });

      const error = yield* deploy.run.pipe(Effect.flip);

      expect(error).toStrictEqual(new ConvexSchemaValidationError());
      expect(deployFlags(convex)).toStrictEqual([[]]);
      expect(deploy.written.size).toBe(0);
    }),
  );

  it.effect("merge queue: points the web build at the placeholder without touching Convex", () =>
    Effect.gen(function* () {
      const convex = fakeConvex(() => Effect.succeed(CONVEX_URL));
      const deploy = deployWith({
        convex,
        // No deploy key: a merge-queue build pushes no backend.
        env: {
          VERCEL_BRANCH_URL: previewEnv.VERCEL_BRANCH_URL,
          VERCEL_ENV: "preview",
          VERCEL_GIT_COMMIT_REF: "gh-readonly-queue/main/pr-280-0a1b2c3d",
        },
      });

      yield* deploy.run;

      expect(convex.calls).toStrictEqual([]);
      expect(deploy.written.get(webEnvFile)).toContain(
        `VITE_CONVEX_URL=${MERGE_QUEUE_PLACEHOLDER_CONVEX_URL}\n`,
      );
      expect(deploy.written.get(webEnvFile)).toContain("VITE_HAS_DEMO_LOGIN=false\n");
      expect(deploy.written.get(webEnvFile)).not.toContain("VITE_DEMO_PASSWORD");
    }),
  );

  it.effect.each([
    ["is missing", undefined, "PERSONAL_DATA_KEY is not set for Production"],
    ["is the public development key", DEV_PERSONAL_DATA_KEY, "public development key"],
    ["isn't 32 bytes of base64", "too-short", "32 bytes as base64"],
  ] as const)("production: refuses to deploy when PERSONAL_DATA_KEY %s", ([, key, message]) =>
    Effect.gen(function* () {
      const convex = fakeConvex(() => Effect.succeed(CONVEX_URL));
      const env = key === undefined ? sharedEnv : { ...sharedEnv, PERSONAL_DATA_KEY: key };
      const deploy = deployWith({ convex, env });

      const error = yield* deploy.run.pipe(Effect.flip);

      expect(error).toBeInstanceOf(PersonalDataKeyError);
      expect(String(error)).toContain(message);
      // The refusal never repeats the value it refused.
      expect(String(error)).not.toContain(key ?? PRODUCTION_KEY);
      expect(convex.calls).toStrictEqual([]);
      expect(deploy.written.size).toBe(0);
    }),
  );

  it.effect("preview: a malformed PERSONAL_DATA_KEY fails the build instead of falling back", () =>
    Effect.gen(function* () {
      const convex = fakeConvex(() => Effect.succeed(CONVEX_URL));
      const deploy = deployWith({ convex, env: { ...previewEnv, PERSONAL_DATA_KEY: "too-short" } });

      const error = yield* deploy.run.pipe(Effect.flip);

      expect(error).toBeInstanceOf(PersonalDataKeyError);
      expect(convex.calls).toStrictEqual([]);
    }),
  );

  it.effect.each(["CONVEX_DEPLOY_KEY", "BETTER_AUTH_SECRET", "EMAIL_FROM", "RESEND_API_KEY"])(
    "fails before deploying when %s is missing",
    (missing) =>
      Effect.gen(function* () {
        const convex = fakeConvex(() => Effect.succeed(CONVEX_URL));
        const env = Object.fromEntries(
          Object.entries(productionEnv).filter(([name]) => name !== missing),
        );
        const deploy = deployWith({ convex, env });

        const result = yield* Effect.result(deploy.run);

        expect(Result.isFailure(result)).toBe(true);
        expect(convex.calls).toStrictEqual([]);
        expect(deploy.written.size).toBe(0);
      }),
  );
});
