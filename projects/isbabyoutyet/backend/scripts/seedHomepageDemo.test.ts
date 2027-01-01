// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { ConvexCliError, ConvexPreviewName, ConvexRunOutputError } from "@workspace/convex-cli";
import type { ConvexCli } from "@workspace/convex-cli";
import { fakeConvexCli as fakeConvexCliFrom } from "@workspace/convex-cli/testing";
import { Data, Effect, FileSystem, Layer, Option, Result, Schema, Sink, Stream } from "effect";
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http";
import type { HttpClientRequest } from "effect/http";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { TestConsole } from "effect/testing";
import sharp from "sharp";
import { HOMEPAGE_DEMO_PHOTO_KEYS, homepageDemoLocales } from "../src/homepageDemoFeed";
import { LfsPointersError, seedHomepageDemo, seedHomepageDemoPhotos } from "./seedHomepageDemo";

const ExitStatus = Data.taggedEnum<ChildProcessSpawner.ExitStatus>();

const UPLOAD_URL = "https://upload.convex.test/api/storage/upload";
const LFS_POINTER = new TextEncoder().encode("version https://git-lfs.github.com/spec/v1\n");
const jpeg = await sharp({
  create: { background: "#f80", channels: 3, height: 16, width: 16 },
})
  .jpeg()
  .toBuffer();

type Reply = (args: ReadonlyArray<string>) => Effect.Effect<string, ConvexCliError>;

type FakeConvex = {
  calls: () => Array<ReadonlyArray<string>>;
  callsTo: (functionName: string) => Array<ReadonlyArray<string>>;
  layer: Layer.Layer<ConvexCli>;
};

/** A `ConvexCli` that answers `convex run <function>` from `replies`, recording every call's args. */
function fakeConvexCli(replies: Partial<Record<string, Reply>>): FakeConvex {
  const convex = fakeConvexCliFrom((call) => {
    const reply = replies[call.args[1] ?? ""];
    return reply ? reply(call.args) : Effect.die(`unexpected convex ${call.args.join(" ")}`);
  });
  const calls = () => convex.calls.map((call) => call.args);
  const callsTo = (functionName: string) => calls().filter((args) => args[1] === functionName);
  return { calls, callsTo, layer: convex.layer };
}

const CountArgs = Schema.fromJsonString(Schema.Struct({ count: Schema.Number }));

/** `<UPLOAD_URL>/<photo index>/<render>?token=signed`, so each upload's storage id names its slot. */
const seedingReplies = {
  "homepageDemo:generatePhotoUploadUrls": (args) => {
    const count = Schema.decodeUnknownSync(CountArgs)(args[2]).count;
    const urls = Array.from({ length: count }, (_, i) => ({
      photo: `${UPLOAD_URL}/${i}/photo?token=signed`,
      pushImage: `${UPLOAD_URL}/${i}/pushImage?token=signed`,
      thumbnail: `${UPLOAD_URL}/${i}/thumbnail?token=signed`,
    }));
    return Effect.succeed(JSON.stringify(urls));
  },
  "homepageDemo:hasCompletePhotoSet": () => Effect.succeed("false"),
  "homepageDemo:refreshAll": () =>
    Effect.succeed(
      JSON.stringify(
        homepageDemoLocales().map((locale) => ({ babyId: "baby", locale, publicId: locale })),
      ),
    ),
} satisfies Record<string, Reply>;

function cliFailure(stderr: string) {
  return new ConvexCliError({
    command: "run homepageDemo:hasCompletePhotoSet",
    exitCode: 1,
    stderr,
    stdout: "",
  });
}

type FakeUploads = {
  layer: Layer.Layer<HttpClient.HttpClient>;
  requests: Array<HttpClientRequest.HttpClientRequest>;
};

/** An `HttpClient` that answers each upload with `{ storageId: "stored:<photo index>/<render>" }`. */
function fakeUploads(opts: { reachable: boolean }): FakeUploads {
  const requests: Array<HttpClientRequest.HttpClientRequest> = [];
  const layer = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.suspend(() => {
        requests.push(request);
        return opts.reachable
          ? Effect.succeed(
              HttpClientResponse.fromWeb(
                request,
                Response.json({
                  storageId: `stored:${request.url.slice(UPLOAD_URL.length + 1).replace(/\?.*$/u, "")}`,
                }),
              ),
            )
          : Effect.fail(
              new HttpClientError.HttpClientError({
                reason: new HttpClientError.TransportError({
                  cause: new TypeError("fetch failed"),
                  request,
                }),
              }),
            );
      }),
    ),
  );
  return { layer, requests };
}

/** Serves `files[n]` for the n-th read, then repeats the last one. */
function photoFiles(files: ReadonlyArray<Uint8Array>) {
  let reads = 0;
  return FileSystem.layerNoop({
    readFile: () => Effect.sync(() => files[Math.min(reads++, files.length - 1)] ?? jpeg),
  });
}

type FakeSpawner = {
  commands: Array<ChildProcess.Command>;
  layer: Layer.Layer<ChildProcessSpawner.ChildProcessSpawner>;
};

function fakeSpawner(): FakeSpawner {
  const commands: Array<ChildProcess.Command> = [];
  const layer = Layer.succeed(
    ChildProcessSpawner.ChildProcessSpawner,
    ChildProcessSpawner.make((command) =>
      Effect.sync(() => {
        commands.push(command);
        return ChildProcessSpawner.makeHandle({
          all: Stream.empty,
          exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(0)),
          exitStatus: Effect.succeed(ExitStatus.Exited({ code: ChildProcessSpawner.ExitCode(0) })),
          getInputFd: () => Sink.drain,
          getOutputFd: () => Stream.empty,
          isRunning: Effect.succeed(false),
          kill: () => Effect.void,
          pid: ChildProcessSpawner.ProcessId(1),
          stderr: Stream.empty,
          stdin: Sink.drain,
          stdout: Stream.empty,
          unref: Effect.succeed(Effect.void),
        });
      }),
    ),
  );
  return { commands, layer };
}

function seed<A, E>(
  program: Effect.Effect<
    A,
    E,
    | ConvexCli
    | FileSystem.FileSystem
    | HttpClient.HttpClient
    | ChildProcessSpawner.ChildProcessSpawner
  >,
  services: {
    convex: Layer.Layer<ConvexCli>;
    files?: Layer.Layer<FileSystem.FileSystem>;
    spawner?: Layer.Layer<ChildProcessSpawner.ChildProcessSpawner>;
    uploads?: Layer.Layer<HttpClient.HttpClient>;
  },
) {
  return Effect.gen(function* () {
    const result = yield* Effect.result(program);
    const logs = yield* TestConsole.logLines;
    const errors = yield* TestConsole.errorLines;
    return { errors, logs, result };
  }).pipe(
    Effect.provideService(ConvexPreviewName, Option.some("pr-123")),
    Effect.provide(
      Layer.mergeAll(
        services.convex,
        services.files ?? photoFiles([jpeg]),
        services.spawner ?? fakeSpawner().layer,
        services.uploads ?? fakeUploads({ reachable: true }).layer,
      ),
    ),
  );
}

const RefreshAllArgs = Schema.fromJsonString(
  Schema.Struct({
    photos: Schema.Record(
      Schema.String,
      Schema.Struct({
        blurDataUrl: Schema.String,
        photoId: Schema.String,
        pushImageId: Schema.String,
        thumbnailId: Schema.String,
      }),
    ),
  }),
);

describe("seedHomepageDemoPhotos", () => {
  it.effect("skips uploads when every photo is already stored", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli({
        "homepageDemo:hasCompletePhotoSet": () => Effect.succeed("[CONVEX Q] log line\ntrue\n"),
      });

      const run = yield* seed(seedHomepageDemoPhotos, { convex: convex.layer });

      expect(run.result).toStrictEqual(Result.succeed(undefined));
      expect(run.logs).toStrictEqual(["Homepage demo photos already stored — skipping uploads."]);
      expect(convex.calls()).toStrictEqual([
        ["run", "homepageDemo:hasCompletePhotoSet", "{}", "--preview-name", "pr-123"],
      ]);
    }),
  );

  it.effect("fails when the Convex CLI fails", () =>
    Effect.gen(function* () {
      const failure = cliFailure("✖ Network error");
      const convex = fakeConvexCli({
        "homepageDemo:hasCompletePhotoSet": () => Effect.fail(failure),
      });

      const run = yield* seed(seedHomepageDemoPhotos, { convex: convex.layer });

      expect(run.result).toStrictEqual(Result.fail(failure));
    }),
  );

  it.effect("fails with the raw output when `convex run` prints something undecodable", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli({
        "homepageDemo:hasCompletePhotoSet": () => Effect.succeed("maybe"),
      });

      const run = yield* seed(seedHomepageDemoPhotos, { convex: convex.layer });

      expect(run.result).toStrictEqual(
        Result.fail(
          new ConvexRunOutputError({
            functionName: "homepageDemo:hasCompletePhotoSet",
            stdout: "maybe",
          }),
        ),
      );
    }),
  );

  it.effect(
    "uploads three renders per photo with one URL batch, then refreshes every locale in one call",
    () =>
      Effect.gen(function* () {
        const convex = fakeConvexCli(seedingReplies);
        const uploads = fakeUploads({ reachable: true });

        const run = yield* seed(seedHomepageDemoPhotos, {
          convex: convex.layer,
          uploads: uploads.layer,
        });

        expect(run.result).toStrictEqual(Result.succeed(undefined));
        expect(convex.calls().map((args) => args[1])).toStrictEqual([
          "homepageDemo:hasCompletePhotoSet",
          "homepageDemo:generatePhotoUploadUrls",
          "homepageDemo:refreshAll",
        ]);
        expect(convex.callsTo("homepageDemo:generatePhotoUploadUrls")[0]?.[2]).toBe(
          JSON.stringify({ count: HOMEPAGE_DEMO_PHOTO_KEYS.length }),
        );
        expect(
          convex.calls().every((args) => args.slice(-2).join(" ") === "--preview-name pr-123"),
        ).toBe(true);

        expect(uploads.requests).toHaveLength(HOMEPAGE_DEMO_PHOTO_KEYS.length * 3);
        for (const request of uploads.requests) {
          const contentType = "contentType" in request.body ? request.body.contentType : null;
          expect([request.method, contentType]).toStrictEqual(["POST", "image/jpeg"]);
        }

        const refreshes = convex
          .callsTo("homepageDemo:refreshAll")
          .map((args) => Schema.decodeUnknownSync(RefreshAllArgs)(args[2]));
        expect(refreshes).toHaveLength(1);
        expect(Object.keys(refreshes[0]?.photos ?? {})).toStrictEqual([
          ...HOMEPAGE_DEMO_PHOTO_KEYS,
        ]);
        HOMEPAGE_DEMO_PHOTO_KEYS.forEach((key, index) => {
          expect(refreshes[0]?.photos[key]).toStrictEqual({
            blurDataUrl: expect.stringMatching(/^data:image\/jpeg;base64,/),
            photoId: `stored:${index}/photo`,
            pushImageId: `stored:${index}/pushImage`,
            thumbnailId: `stored:${index}/thumbnail`,
          });
        });
        expect(run.logs.filter((line) => String(line).startsWith("Uploaded "))).toHaveLength(
          HOMEPAGE_DEMO_PHOTO_KEYS.length,
        );
        expect(
          run.logs.filter((line) => String(line).startsWith("Homepage demo seeded")),
        ).toStrictEqual(
          homepageDemoLocales().map(
            (locale) => `Homepage demo seeded (${locale}): /baby/${locale}`,
          ),
        );
      }),
  );

  it.effect("fails when an upload POST cannot reach the backend", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli(seedingReplies);

      const run = yield* seed(seedHomepageDemoPhotos, {
        convex: convex.layer,
        uploads: fakeUploads({ reachable: false }).layer,
      });

      const error = Option.getOrThrow(Result.getFailure(run.result));
      expect(error.message).toContain(`Could not upload a photo: `);
      expect(error.message).toContain(UPLOAD_URL);
      expect(error.message).not.toContain("signed");
      expect(convex.callsTo("homepageDemo:refreshAll")).toStrictEqual([]);
    }),
  );

  it.effect("pulls Git LFS objects when the checkout only has pointers", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli(seedingReplies);
      const spawner = fakeSpawner();
      const pointers = HOMEPAGE_DEMO_PHOTO_KEYS.map(() => LFS_POINTER);

      const run = yield* seed(seedHomepageDemoPhotos, {
        convex: convex.layer,
        files: photoFiles([...pointers, jpeg]),
        spawner: spawner.layer,
      });

      expect(run.result).toStrictEqual(Result.succeed(undefined));
      expect(
        spawner.commands.map((command) =>
          ChildProcess.isStandardCommand(command)
            ? [command.command, ...command.args.slice(0, 2)]
            : [],
        ),
      ).toStrictEqual([["git", "lfs", "pull"]]);
      expect(run.logs[0]).toBe("Git LFS pointer files detected — running git lfs pull");
    }),
  );

  it.effect("fails when photos are still Git LFS pointers after pulling", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli(seedingReplies);

      const run = yield* seed(seedHomepageDemoPhotos, {
        convex: convex.layer,
        files: photoFiles([LFS_POINTER]),
      });

      expect(run.result).toStrictEqual(Result.fail(new LfsPointersError()));
      expect(convex.callsTo("homepageDemo:generatePhotoUploadUrls")).toStrictEqual([]);
    }),
  );
});

describe("seedHomepageDemo", () => {
  it.effect("leaves an initialized demo to the daily cron", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli({
        "homepageDemo:hasCompletePhotoSet": () => Effect.succeed("true"),
      });

      const run = yield* seed(seedHomepageDemo({ photos: "required" }), { convex: convex.layer });

      expect(run.logs).toStrictEqual([
        "Homepage demo already initialized — daily cron handles resets.",
      ]);
      expect(convex.calls()).toHaveLength(1);
    }),
  );

  it.effect("seeds the fixture text first, then the photos", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli(seedingReplies);

      const run = yield* seed(seedHomepageDemo({ photos: "required" }), { convex: convex.layer });

      expect(run.result).toStrictEqual(Result.succeed(undefined));
      const photoCounts = convex
        .callsTo("homepageDemo:refreshAll")
        .map(
          (args) => Object.keys(Schema.decodeUnknownSync(RefreshAllArgs)(args[2]).photos).length,
        );
      expect(photoCounts).toStrictEqual([0, HOMEPAGE_DEMO_PHOTO_KEYS.length]);
    }),
  );

  it.effect("best-effort: a failed photo upload leaves the text seeded and warns", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli(seedingReplies);

      const run = yield* seed(seedHomepageDemo({ photos: "best-effort" }), {
        convex: convex.layer,
        uploads: fakeUploads({ reachable: false }).layer,
      });

      expect(run.result).toStrictEqual(Result.succeed(undefined));
      expect(convex.callsTo("homepageDemo:refreshAll")).toHaveLength(1);
      expect(run.errors).toStrictEqual([
        expect.stringMatching(
          /^⚠️ {2}Homepage demo photos were not stored \(.+\)\. The text is seeded/,
        ),
      ]);
    }),
  );

  it.effect("required: a failed photo upload fails the seed", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli(seedingReplies);

      const run = yield* seed(seedHomepageDemo({ photos: "required" }), {
        convex: convex.layer,
        uploads: fakeUploads({ reachable: false }).layer,
      });

      expect(Result.isFailure(run.result)).toBe(true);
    }),
  );
});
