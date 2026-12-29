/**
 * `Convex.Functions` with what this repo's deployments need around it. The
 * push, its key, its variables and its state stay Alchemy's.
 *
 * - `start_push` can answer 408 on a new deployment: the push runs once more.
 * - Convex refuses a push whose schema the stored documents don't fit, and
 *   changes nothing. A preview is then emptied in place (its name, URL and
 *   variables stay) and pushed again. Any other deployment only fails. The error
 *   leaves the documents out: GitHub shows this repo's logs to all.
 * - Only a preview ever loses a variable because it left `env`, or because the
 *   resource is deleted.
 */
import { Functions } from "@alchemy.run/convex";
import { ConvexCli, isSchemaValidationFailure, isStartPushTimeout } from "@workspace/convex-cli";
import { effect as providerEffect, findProvider } from "alchemy/Provider";
import { Stage } from "alchemy/Stage";
import { Effect, FileSystem, Path, Schema } from "effect";
import { withDeploymentCli } from "./deploymentCli";
import { PRODUCTION_STAGE, requirePreview } from "./requirePreview";

/** @internal Exported for tests. */
export class StoredDocumentsMismatchError extends Schema.TaggedError<StoredDocumentsMismatchError>()(
  "StoredDocumentsMismatchError",
  { details: Schema.String, url: Schema.String },
) {
  override get message() {
    return `Stored documents on ${this.url} don't fit the pushed schema, so nothing was pushed or deleted. Migrate them first.\n${this.details}`;
  }
}

/** The part of Alchemy's `CodePushFailed` that tells one failure from another. */
const isPushFailure = Schema.is(
  Schema.Struct({ _tag: Schema.Literal("CodePushFailed"), outputTail: Schema.String }),
);

/**
 * What Convex's refusal says without quoting a document. Not the rest of the
 * first line, nor the path: both can hold the keys of a record.
 */
const SAFE_PARTS =
  /Schema validation failed in component "[^"]*"|^Document with ID "\w*" in table "\w*"|^Validator: .*$/gm;

const isMismatch = Schema.is(StoredDocumentsMismatchError);

/** An empty ZIP archive: only its end record. */
const EMPTY_ZIP = Uint8Array.of(0x50, 0x4b, 0x05, 0x06, ...Array.from({ length: 18 }, () => 0));

/**
 * Deletes every document of a deployment, in the app and in its components.
 *
 * @internal Exported for tests.
 */
export const emptyDeployment = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const convex = yield* ConvexCli;
  const zip = path.join(yield* fs.makeTempDirectoryScoped(), "empty.zip");
  yield* fs.writeFile(zip, EMPTY_ZIP);
  yield* convex.run(["import", "--replace-all", "--yes", zip]);
}).pipe(Effect.scoped);

/**
 * Takes over from the `Convex.Functions` provider of `Convex.providers()`,
 * which has to be in its context.
 */
export const FunctionsProvider = () =>
  providerEffect(
    Functions,
    Effect.gen(function* () {
      const functions = yield* findProvider(Functions);
      return {
        ...functions,
        delete: Effect.fn(function* (input: Parameters<typeof functions.delete>[0]) {
          const target = input.olds.deployment;
          if (target !== undefined) {
            yield* requirePreview(target.deploymentName).pipe(
              // Its variables went with it, as Alchemy finds out next.
              Effect.catchTag("DeploymentNotFound", () => Effect.void),
            );
          }
          yield* functions.delete(input);
        }),
        reconcile: Effect.fn(function* (input: Parameters<typeof functions.reconcile>[0]) {
          const { news, output, session } = input;
          const target = news.deployment;
          const isPreview = (yield* Stage) !== PRODUCTION_STAGE;
          if (target !== undefined && isPreview) {
            // It can have been promoted since the plan.
            yield* requirePreview(target.deploymentName);
          }
          const push = functions
            .reconcile({
              ...input,
              // Alchemy removes the names that are here and no longer in `env`.
              output: output && {
                ...output,
                envNames: output.envNames.filter(
                  (name) => isPreview || Object.hasOwn(news.env ?? {}, name),
                ),
              },
            })
            .pipe(
              Effect.retry({
                times: 1,
                while: (error) => isPushFailure(error) && isStartPushTimeout(error.outputTail),
              }),
              Effect.mapError((error) =>
                isPushFailure(error) && isSchemaValidationFailure(error.outputTail)
                  ? new StoredDocumentsMismatchError({
                      details: (error.outputTail.match(SAFE_PARTS) ?? []).join("\n"),
                      url: (news.deployment ?? news.backend).url,
                    })
                  : error,
              ),
            );
          return yield* push.pipe(
            Effect.catch(
              Effect.fnUntraced(function* (error) {
                if (target === undefined || !isPreview || !isMismatch(error)) {
                  return yield* Effect.fail(error);
                }
                // Asked again: the push took a while, and this deletes everything.
                yield* requirePreview(target.deploymentName);
                yield* session.note(
                  "Stored documents don't fit the new schema: emptying the preview...",
                );
                yield* emptyDeployment.pipe(
                  withDeploymentCli({
                    deploymentName: target.deploymentName,
                    rootDir: news.rootDir,
                  }),
                );
                return yield* push;
              }),
            ),
          );
        }),
      };
    }),
  );
