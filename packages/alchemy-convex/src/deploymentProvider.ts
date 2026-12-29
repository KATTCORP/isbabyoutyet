/**
 * `Convex.Deployment` for previews only. Alchemy's own writes the declared type
 * over the live one, and deletes by name: a preview that was promoted to
 * production would be made a preview again, emptied, or deleted with its pull
 * request. So every step first looks at the live type, and refuses.
 */
import { Deployment } from "@alchemy.run/convex";
import type { DeploymentAttributes, DeploymentProps } from "@alchemy.run/convex";
import { effect as providerEffect, findProvider } from "alchemy/Provider";
import { Effect } from "effect";
import { NotAPreviewError } from "./requirePreview";

/**
 * Takes over from the `Convex.Deployment` provider of `Convex.providers()`,
 * which has to be in its context.
 */
export const DeploymentProvider = () =>
  providerEffect(
    Deployment,
    Effect.gen(function* () {
      const deployments = yield* findProvider(Deployment);

      /** Alchemy's `read`, by name or else by reference, of a preview alone. */
      const read = Effect.fnUntraced(function* (input: {
        fqn: string;
        id: string;
        instanceId: string;
        olds: DeploymentProps;
        output: DeploymentAttributes | undefined;
      }) {
        const live = yield* deployments.read?.(input) ?? Effect.undefined;
        if (live !== undefined && live.type !== "preview") {
          return yield* new NotAPreviewError({
            deploymentName: live.deploymentName,
            deploymentType: live.type,
          });
        }
        return live;
      });

      return {
        ...deployments,
        delete: Effect.fn(function* (input: Parameters<typeof deployments.delete>[0]) {
          yield* read(input);
          yield* deployments.delete(input);
        }),
        diff: Effect.fn(function* (input: Parameters<NonNullable<typeof deployments.diff>>[0]) {
          yield* read(input);
          return yield* deployments.diff?.(input) ?? Effect.void;
        }),
        read,
        reconcile: Effect.fn(function* (input: Parameters<typeof deployments.reconcile>[0]) {
          const { news, output } = input;
          // As `reconcile` finds it: by the name in state, then by the reference.
          const byName = output && (yield* read({ ...input, olds: news, output }));
          if (byName === undefined) {
            yield* read({ ...input, olds: news, output: undefined });
          }
          return yield* deployments.reconcile(input);
        }),
      };
    }),
  );
