import { describe, expect, it } from "@effect/vitest";
import { ConfigProvider, Effect, Layer } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { projectOfProduction } from "./projectOfProduction";

/** Convex's API, where `answer` is all it says, and a token to ask with. */
function convexApi(answer: () => Response) {
  return Layer.merge(
    Layer.succeed(
      HttpClient.HttpClient,
      HttpClient.make((request) => {
        expect(request.url).toContain("/v1/projects/111/deployment");
        expect(request.method).toBe("GET");
        return Effect.succeed(HttpClientResponse.fromWeb(request, answer()));
      }),
    ),
    ConfigProvider.layer(ConfigProvider.fromUnknown({ CONVEX_ACCESS_TOKEN: "team-token" })),
  );
}

const check = projectOfProduction({ deploymentName: "happy-otter-123", projectId: 111 });

describe("projectOfProduction", () => {
  it.effect("gives the ID of the project that has the expected production", () =>
    Effect.gen(function* () {
      expect(yield* check).toBe(111);
    }).pipe(Effect.provide(convexApi(() => Response.json({ name: "happy-otter-123" })))),
  );

  it.effect("refuses a project with another production", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(check);
      expect(error.message).toContain("has brave-cat-9 as its production deployment");
    }).pipe(Effect.provide(convexApi(() => Response.json({ name: "brave-cat-9" })))),
  );

  it.effect("refuses a project without one, where Alchemy would make an empty one", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(check);
      expect(error.message).toContain("has nothing as its production deployment");
    }).pipe(Effect.provide(convexApi(() => new Response("{}", { status: 404 })))),
  );

  it.effect("fails when Convex refuses the token", () =>
    Effect.gen(function* () {
      expect(yield* Effect.isFailure(check)).toBe(true);
    }).pipe(Effect.provide(convexApi(() => Response.json({ name: "x" }, { status: 403 })))),
  );
});
