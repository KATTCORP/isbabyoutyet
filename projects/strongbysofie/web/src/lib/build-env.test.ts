import { describe, expect, it } from "vitest";

import { BuildEnvError, parseBuildEnv } from "@/lib/build-env";
import type { BuildEnv } from "@/lib/build-env";

const complete: BuildEnv = {
  SENTRY_AUTH_TOKEN: "sntrys_token",
  VITE_CONVEX_SITE_URL: "https://happy-otter-123.convex.site",
  VITE_CONVEX_URL: "https://happy-otter-123.convex.cloud",
  VITE_SENTRY_DSN: "https://key@o1.ingest.sentry.io/2",
  VITE_SITE_URL: "https://strongbysofie.katt.dev",
};

describe("parseBuildEnv", () => {
  it("accepts a complete environment", () => {
    expect(parseBuildEnv({ ...complete, UNRELATED: "x" })).toEqual(complete);
  });

  it("names every missing variable", () => {
    expect(() =>
      parseBuildEnv({
        ...complete,
        SENTRY_AUTH_TOKEN: "",
        VITE_CONVEX_SITE_URL: undefined,
        VITE_SENTRY_DSN: undefined,
      }),
    ).toThrow(
      new BuildEnvError(
        [
          "The production build needs these environment variables:",
          "  - SENTRY_AUTH_TOKEN: missing",
          "  - VITE_CONVEX_SITE_URL: missing",
          "  - VITE_SENTRY_DSN: missing",
        ].join("\n"),
      ),
    );
  });

  it("rejects a malformed URL", () => {
    expect(() => parseBuildEnv({ ...complete, VITE_CONVEX_URL: "not a url" })).toThrow(
      /VITE_CONVEX_URL: Invalid URL/,
    );
  });
});
