/**
 * Every demo studio's seed. Norrsken Studio (`demoStudio.ts`) is the public
 * demo, seeded in every environment and owned by a sentinel user. The
 * showcase studios are seeded on local backends and Vercel previews (never
 * production), each owned by a test coach from `seedCredentials.ts`; Åsa
 * Lindqvist-Öberg has no studio, to show the onboarding state.
 */
import { DEMO_OWNER_USER_ID, DEMO_STUDIO } from "./demoStudio";
import { HANNAH_PRICE_PILATES } from "./hannahPricePilates";
import { KRAFT_MUAY_THAI } from "./kraftMuayThai";
import type { DemoSeedKey, ShowcaseStudioKey } from "./keys";
import type { SeedStudio } from "./types";

export { DEMO_SEED_KEYS, SHOWCASE_STUDIO_KEYS } from "./keys";
export type { DemoSeedKey, ShowcaseStudioKey } from "./keys";

export type ShowcaseStudio = {
  content: SeedStudio;
  /** The test coach who owns it. */
  ownerEmail: string;
};

export const SHOWCASE_STUDIOS = {
  hannahPricePilates: { content: HANNAH_PRICE_PILATES, ownerEmail: "hannah.price@example.com" },
  kraftMuayThai: { content: KRAFT_MUAY_THAI, ownerEmail: "elin.andersson@example.com" },
} as const satisfies Record<ShowcaseStudioKey, ShowcaseStudio>;

/** A demo studio's content by its seed key (`demoSeeds.seed`). */
export const DEMO_SEED_CONTENT = {
  hannahPricePilates: HANNAH_PRICE_PILATES,
  kraftMuayThai: KRAFT_MUAY_THAI,
  norrskenStudio: DEMO_STUDIO,
} as const satisfies Record<DemoSeedKey, SeedStudio>;

export { DEMO_OWNER_USER_ID };
