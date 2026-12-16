/**
 * The showcase studios seeded on local backends and Vercel previews (never
 * production), each owned by a test coach from `seedCredentials.ts`. Åsa
 * Lindqvist-Öberg has no studio, to show the onboarding state. The demo
 * studio (`demoStudio.ts`) is separate: it is seeded everywhere.
 */
import { HANNAH_PRICE_PILATES } from "./hannahPricePilates";
import { KRAFT_MUAY_THAI } from "./kraftMuayThai";
import type { SeedStudio } from "./types";

export const SHOWCASE_STUDIO_KEYS = ["kraftMuayThai", "hannahPricePilates"] as const;
export type ShowcaseStudioKey = (typeof SHOWCASE_STUDIO_KEYS)[number];

export type ShowcaseStudio = {
  content: SeedStudio;
  /** The test coach who owns it. */
  ownerEmail: string;
};

export const SHOWCASE_STUDIOS = {
  hannahPricePilates: { content: HANNAH_PRICE_PILATES, ownerEmail: "hannah.price@example.com" },
  kraftMuayThai: { content: KRAFT_MUAY_THAI, ownerEmail: "elin.andersson@example.com" },
} as const satisfies Record<ShowcaseStudioKey, ShowcaseStudio>;
