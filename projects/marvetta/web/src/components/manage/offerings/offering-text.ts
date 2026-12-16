/**
 * How offerings read on the coach's screens: the weekly rule, the price,
 * the level, which language is still unwritten, and converting the
 * editor's text fields to and from the API's units.
 */
import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";
import type { LocalizedText, OfferingKind } from "@marvetta/backend/convex/validators";
import { OFFERING_LEVELS } from "@marvetta/backend/src/studioOptions";
import type { OfferingLevel } from "@marvetta/backend/src/studioOptions";

import { formatMoney } from "@/lib/format";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

const OFFERING_KINDS = ["class", "course", "pt"] as const;

/** Whether a URL segment names a kind of offering. */
export function isOfferingKind(value: string): value is OfferingKind {
  return OFFERING_KINDS.some((kind) => kind === value);
}

/** The API types `level` as a string; anything unknown reads as all levels. */
export function offeringLevel(value: string): OfferingLevel {
  return OFFERING_LEVELS.find((level) => level === value) ?? "allLevels";
}

const levelLabels = {
  advanced: m.offering_level_advanced,
  allLevels: m.offering_level_all,
  beginner: m.offering_level_beginner,
  intermediate: m.offering_level_intermediate,
} satisfies Record<OfferingLevel, () => string>;

export function levelLabel(level: OfferingLevel): string {
  return levelLabels[level]();
}

/** ISO weekday (1 = Monday) in the UI's language ("tisdag", "Tuesday"). */
export function weekdayName(weekday: number): string {
  // 1 January 2024 was a Monday.
  return new Intl.DateTimeFormat(getLocale(), { timeZone: "UTC", weekday: "long" }).format(
    Date.UTC(2024, 0, weekday),
  );
}

/** "Every Tuesday at 18:30" for a class, or null for courses and PT. */
export function weeklyRuleLabel(offering: Pick<Doc<"offerings">, "weekly">): string | null {
  return offering.weekly
    ? m.offering_rule({
        time: offering.weekly.startLocal,
        weekday: weekdayName(offering.weekly.weekday),
      })
    : null;
}

/** "200 kr per session", or the whole course's price. */
export function priceLabel(opts: { currency: string; kind: OfferingKind; priceOre: number }) {
  const price = formatMoney({ currency: opts.currency, ore: opts.priceOre });
  return opts.kind === "course"
    ? m.offering_price_course({ price })
    : m.offering_price_session({ price });
}

/** The language a coach hasn't written the title in yet, or null when both are. */
export function missingLanguage(title: LocalizedText): "en" | "sv" | null {
  if (title.en.trim() && !title.sv.trim()) {
    return "sv";
  }
  if (title.sv.trim() && !title.en.trim()) {
    return "en";
  }
  return null;
}

/** Öre as the editor shows it: "200", "199.50". */
export function oreToInput(ore: number): string {
  return ore % 100 === 0 ? String(ore / 100) : (ore / 100).toFixed(2);
}

/** What a coach typed as a price ("199,50", "200") in öre, or null when it isn't one. */
export function inputToOre(value: string): number | null {
  const normalized = value.trim().replaceAll(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  return Math.round(Number(normalized) * 100);
}

/** The currency's sign for the price field ("kr", "£"). */
export function currencySymbol(currency: string): string {
  const parts = new Intl.NumberFormat(getLocale(), {
    currency,
    currencyDisplay: "narrowSymbol",
    style: "currency",
  }).formatToParts(0);
  return parts.find((part) => part.type === "currency")?.value ?? currency;
}
