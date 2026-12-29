import { providers as convexProviders } from "@alchemy.run/convex";
import { Layer } from "effect";
import { DeploymentProvider } from "./deploymentProvider";
import { FunctionsProvider } from "./functionsProvider";

/** `Convex.providers()`, with this package's `Deployment` and `Functions` in place of theirs. */
export const providers = () =>
  Layer.merge(DeploymentProvider(), FunctionsProvider()).pipe(
    Layer.provideMerge(convexProviders()),
  );
