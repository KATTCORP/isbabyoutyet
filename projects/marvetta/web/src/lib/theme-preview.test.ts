import { describe, expect, test } from "vitest";

import {
  demoStudioHref,
  lookOverride,
  studioLook,
  themePreviewSearchSchema,
} from "@/lib/theme-preview";
import type { LookOverride, StudioLook } from "@/lib/theme-preview";

describe("themePreviewSearchSchema", () => {
  test("keeps known theme and accent keys", () => {
    expect(themePreviewSearchSchema.parse({ accent: "teal", theme: "riso" })).toStrictEqual({
      accent: "teal",
      theme: "riso",
    });
  });

  test("drops unknown, mistyped and missing values instead of failing the page", () => {
    expect(themePreviewSearchSchema.parse({ accent: "neon", theme: "disco" })).toStrictEqual({
      accent: undefined,
      theme: undefined,
    });
    expect(themePreviewSearchSchema.parse({ accent: 3, theme: ["riso"] })).toStrictEqual({
      accent: undefined,
      theme: undefined,
    });
    expect(themePreviewSearchSchema.parse({ week: 2 })).toStrictEqual({});
  });

  test("becomes the loader's deps, with null for none", () => {
    expect(lookOverride({ accent: undefined, theme: "pool" })).toStrictEqual({
      accent: null,
      theme: "pool",
    });
  });
});

describe("studioLook", () => {
  const studio = {
    accent: "clay",
    showcase: true,
    theme: "fightnight",
  } as const satisfies StudioLook & {
    showcase: boolean;
  };
  const none: LookOverride = { accent: null, theme: null };

  test("a showcase studio wears what the link asks for, key by key", () => {
    expect(studioLook({ override: { accent: "teal", theme: "riso" }, studio })).toStrictEqual({
      accent: "teal",
      theme: "riso",
    });
    expect(studioLook({ override: { accent: null, theme: "pool" }, studio })).toStrictEqual({
      accent: "clay",
      theme: "pool",
    });
    expect(studioLook({ override: { accent: "ink", theme: null }, studio })).toStrictEqual({
      accent: "ink",
      theme: "fightnight",
    });
    expect(studioLook({ override: none, studio })).toStrictEqual({
      accent: "clay",
      theme: "fightnight",
    });
  });

  test("a coach's own studio always wears its own look", () => {
    expect(
      studioLook({
        override: { accent: "teal", theme: "riso" },
        studio: { ...studio, showcase: false },
      }),
    ).toStrictEqual({ accent: "clay", theme: "fightnight" });
  });
});

test("demoStudioHref opens the demo studio in a look", () => {
  expect(demoStudioHref({ accent: "coral", theme: "riso" })).toBe(
    "/norrsken-studio?theme=riso&accent=coral",
  );
});
