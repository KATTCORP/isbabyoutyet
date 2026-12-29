import { getDeployment } from "@distilled.cloud/convex/management";
import { Effect, Schema } from "effect";

/** The one stage that deploys production, as in `cloudflare.yml`. Every other one only touches previews. */
export const PRODUCTION_STAGE = "prod";

/** @internal Exported for tests. */
export class NotAPreviewError extends Schema.TaggedError<NotAPreviewError>()("NotAPreviewError", {
  deploymentName: Schema.String,
  deploymentType: Schema.String,
}) {
  override get message() {
    return `Convex deployment "${this.deploymentName}" is of type "${this.deploymentType}", not a preview. Stopped here. If it was promoted on purpose, delete this stage's Alchemy state and leave the deployment alone.`;
  }
}

/**
 * Fails unless a deployment is a preview by Convex's own account, right now.
 * State, props and the stage only say what it once was: it can be promoted.
 */
export const requirePreview = Effect.fn("requirePreview")(function* (deploymentName: string) {
  const { deploymentType } = yield* getDeployment({ deploymentName });
  if (deploymentType !== "preview") {
    return yield* new NotAPreviewError({ deploymentName, deploymentType });
  }
});
