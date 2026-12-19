import { describe, expect, it } from "vitest";

import { BuildEnvError, parseBuildEnv } from "@/lib/build-env";
import type { BuildEnv } from "@/lib/build-env";

const complete: BuildEnv = {
  SENTRY_AUTH_TOKEN: "sntrys_token",
  VITE_CONVEX_SITE_URL: "https://happy-otter-123.convex.site",
  VITE_CONVEX_URL: "https://happy-otter-123.convex.cloud",
  VITE_HAS_DEMO_LOGIN: "false",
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
        VITE_HAS_DEMO_LOGIN: undefined,
        VITE_SENTRY_DSN: undefined,
      }),
    ).toThrow(
      new BuildEnvError(
        [
          "The production build needs these environment variables:",
          "  - SENTRY_AUTH_TOKEN: missing",
          "  - VITE_CONVEX_SITE_URL: missing",
          "  - VITE_HAS_DEMO_LOGIN: missing",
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

  it("only takes true or false for the demo login flag", () => {
    expect(
      parseBuildEnv({ ...complete, VITE_DEMO_PASSWORD: "pw", VITE_HAS_DEMO_LOGIN: "true" })
        .VITE_HAS_DEMO_LOGIN,
    ).toBe("true");
    expect(() => parseBuildEnv({ ...complete, VITE_HAS_DEMO_LOGIN: "yes" })).toThrow(
      /VITE_HAS_DEMO_LOGIN: /,
    );
  });

  it("needs the demo password with the demo login, and refuses one without it", () => {
    expect(() => parseBuildEnv({ ...complete, VITE_HAS_DEMO_LOGIN: "true" })).toThrow(
      "  - VITE_DEMO_PASSWORD: missing",
    );
    expect(() => parseBuildEnv({ ...complete, VITE_DEMO_PASSWORD: "pw" })).toThrow(
      "  - VITE_DEMO_PASSWORD: must be unset when VITE_HAS_DEMO_LOGIN is false",
    );
  });
});
