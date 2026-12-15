import { describe, expect, it } from "vitest";

import { brandPickerEnabled } from "@/lib/brand-env";

describe("brandPickerEnabled", () => {
  it("locks the production deployment to the default brand", () => {
    expect(brandPickerEnabled("production")).toBe(false);
  });

  it("lets previews, Vercel dev and local builds switch brands", () => {
    expect(brandPickerEnabled("preview")).toBe(true);
    expect(brandPickerEnabled("development")).toBe(true);
    expect(brandPickerEnabled(undefined)).toBe(true);
  });
});
