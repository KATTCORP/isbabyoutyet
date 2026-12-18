import { describe, expect, it } from "vitest";

import { previewDeploymentDefine } from "@/lib/preview-deployment";

const key = "import.meta.env.VITE_PREVIEW_DEPLOYMENT";

describe("previewDeploymentDefine", () => {
  it("names the branch and short commit of a preview build", () => {
    expect(
      previewDeploymentDefine({
        VERCEL_ENV: "preview",
        VERCEL_GIT_COMMIT_REF: "strongbysofie-preview-badge",
        VERCEL_GIT_COMMIT_SHA: "0123456789abcdef0123456789abcdef01234567",
      }),
    ).toEqual({ [key]: JSON.stringify("strongbysofie-preview-badge · 0123456") });
  });

  it("marks a preview without git details with an empty string", () => {
    expect(previewDeploymentDefine({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "" })).toEqual({
      [key]: JSON.stringify(""),
    });
  });

  it.each([
    { env: { VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "main" }, name: "production" },
    { env: { VERCEL_ENV: "development" }, name: "vercel dev" },
    { env: { VITE_PREVIEW_DEPLOYMENT: "sneaky" }, name: "a local build" },
  ])("leaves it undefined on $name", (build) => {
    expect(previewDeploymentDefine(build.env)).toEqual({ [key]: "undefined" });
  });
});
