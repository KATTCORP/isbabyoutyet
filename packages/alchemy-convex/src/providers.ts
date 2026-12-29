import { Functions, providers as convexProviders } from "@alchemy.run/convex";
import { isSchemaValidationFailure } from "@workspace/convex-cli";
import { effect as providerEffect, findProvider } from "alchemy/Provider";
import { Effect, Layer, Schema } from "effect";
import { HiddenOutputError } from "./hiddenOutput";

/** The part of Alchemy's `CodePushFailed` that tells one failure from another. */
const isPushFailure = Schema.is(
  Schema.Struct({ _tag: Schema.Literal("CodePushFailed"), outputTail: Schema.String }),
);

/**
 * Alchemy's `Convex.Functions`, except that a push refused over stored documents
 * doesn't print them.
 *
 * @internal Exported for tests.
 */
export const FunctionsProvider = () =>
  providerEffect(
    Functions,
    Effect.map(findProvider(Functions), (functions) => ({
      ...functions,
      reconcile: (input: Parameters<typeof functions.reconcile>[0]) =>
        functions.reconcile(input).pipe(
          Effect.mapError((error) =>
            isPushFailure(error) && isSchemaValidationFailure(error.outputTail)
              ? HiddenOutputError.of({
                  output: error.outputTail,
                  summary: "Stored documents don't fit the pushed schema, so nothing was pushed.",
                })
              : error,
          ),
        ),
    })),
  );

/** `Convex.providers()`, with the `FunctionsProvider` above. */
export const providers = () => FunctionsProvider().pipe(Layer.provideMerge(convexProviders()));
