/**
 * The seeds a demo studio can be made from (`demoSeeds.seed`). Kept apart
 * from the content so validators can import the list without it.
 */
export const DEMO_SEED_KEYS = ["norrskenStudio", "kraftMuayThai", "hannahPricePilates"] as const;
export type DemoSeedKey = (typeof DEMO_SEED_KEYS)[number];

/** The test coaches' studios: local backends and previews only, never production. */
export const SHOWCASE_STUDIO_KEYS = ["kraftMuayThai", "hannahPricePilates"] as const;
export type ShowcaseStudioKey = (typeof SHOWCASE_STUDIO_KEYS)[number];
