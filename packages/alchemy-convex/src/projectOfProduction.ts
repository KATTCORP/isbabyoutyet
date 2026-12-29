import { Config, Effect, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

class WrongProductionError extends Schema.TaggedError<WrongProductionError>()(
  "WrongProductionError",
  { expected: Schema.String, found: Schema.String, projectId: Schema.Number },
) {
  override get message() {
    return `Convex project ${this.projectId} has ${this.found} as its production deployment, not ${this.expected}. Nothing was changed: check the project ID.`;
  }
}

/**
 * Gives `projectId` back if its production deployment is `deploymentName`, and
 * fails if not. Alchemy adopts whatever production it finds in the project it is
 * given, and moves a deployment it knows to a new project. So with a wrong ID, it
 * would push over someone else's backend. Yield this in the stack, before
 * `Deployment`: then neither has begun.
 */
export const projectOfProduction = Effect.fn("projectOfProduction")(function* (opts: {
  deploymentName: string;
  projectId: number;
}) {
  const client = yield* HttpClient.HttpClient;
  const response = yield* HttpClientRequest.get(
    `https://api.convex.dev/v1/projects/${opts.projectId}/deployment?defaultProd=true`,
  ).pipe(
    HttpClientRequest.bearerToken(yield* Config.Redacted("CONVEX_ACCESS_TOKEN")),
    client.execute,
  );
  const found =
    response.status === 404
      ? "nothing"
      : (yield* HttpClientResponse.filterStatusOk(response).pipe(
          Effect.flatMap(
            HttpClientResponse.schemaBodyJson(Schema.Struct({ name: Schema.NonEmptyString })),
          ),
        )).name;
  if (found !== opts.deploymentName) {
    return yield* new WrongProductionError({
      expected: opts.deploymentName,
      found,
      projectId: opts.projectId,
    });
  }
  return opts.projectId;
});
